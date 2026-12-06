import { NextResponse } from "next/server";
import {
  INITIAL_COMMUNITY_REPORTS,
  type SignReportRecord,
} from "@/data/bandung-seed";
import { isRateLimited } from "@/lib/rate-limit";
import { getSupabaseServerClient } from "@/lib/supabase";
import {
  computeReportTrust,
  validateImageUpload,
  validateReportMetadata,
} from "@/lib/upload-validation";

export async function GET() {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({
      source: "seed",
      reports: INITIAL_COMMUNITY_REPORTS,
    });
  }

  const { data, error } = await supabase
    .from("sign_reports")
    .select(
      "id, sign_type, vehicle_scope, lat, lng, street_name, notes, photo_url, status, confirmations_count, removals_count, created_at",
    )
    .neq("status", "removed")
    .order("confirmations_count", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({
      source: "seed_fallback",
      reports: INITIAL_COMMUNITY_REPORTS,
    });
  }

  const reports: SignReportRecord[] = (data ?? []).map((row) => ({
    id: row.id,
    signType: row.sign_type,
    vehicleScope: row.vehicle_scope ?? "semua",
    lat: row.lat,
    lng: row.lng,
    streetName: row.street_name ?? "",
    notes: row.notes ?? "",
    photoUrl: row.photo_url,
    status: row.status,
    confirmationsCount: row.confirmations_count,
    removalsCount: row.removals_count ?? 0,
    createdAt: row.created_at,
  }));

  return NextResponse.json({ source: "supabase", reports });
}

export async function POST(request: Request) {
  if (isRateLimited(request, "report-post", 5, 10 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Terlalu banyak laporan. Coba lagi beberapa menit lagi." },
      { status: 429 },
    );
  }
  try {
    const formData = await request.formData();
    const file = formData.get("photo");
    const signType = String(formData.get("signType") ?? "");
    const vehicleScope = String(formData.get("vehicleScope") ?? "semua");
    const lat = Number(formData.get("lat"));
    const lng = Number(formData.get("lng"));
    const streetName = String(formData.get("streetName") ?? "");
    const notes = String(formData.get("notes") ?? "");

    const metaCheck = validateReportMetadata({
      signType,
      vehicleScope,
      lat,
      lng,
      streetName,
      notes,
    });
    if (!metaCheck.ok) {
      return NextResponse.json({ error: metaCheck.message }, { status: 400 });
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Foto bukti geo-tag wajib dilampirkan." },
        { status: 400 },
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const fileCheck = validateImageUpload(bytes, file.type);
    if (!fileCheck.ok) {
      const status = fileCheck.code === "FILE_TOO_LARGE" ? 413 : 400;
      return NextResponse.json(
        { error: fileCheck.message, code: fileCheck.code },
        { status },
      );
    }

    const supabase = getSupabaseServerClient();
    if (!supabase) {
      const demoRecord: SignReportRecord = {
        id: `rep-local-${Date.now()}`,
        signType: metaCheck.signType,
        vehicleScope: metaCheck.vehicleScope,
        lat,
        lng,
        streetName: metaCheck.streetName || "Titik Laporan Komunitas",
        notes: metaCheck.notes,
        photoUrl: "",
        status: "pending",
        confirmationsCount: 1,
        removalsCount: 0,
        createdAt: new Date().toISOString(),
      };
      return NextResponse.json(
        {
          source: "local_demo",
          message:
            "Validasi foto & geo-tag lolos! (Mode lokal aktif karena Supabase belum dihubungkan).",
          report: demoRecord,
        },
        { status: 201 },
      );
    }

    const objectPath = `reports/${Date.now()}-${crypto.randomUUID()}.${fileCheck.extension}`;
    const { error: uploadError } = await supabase.storage
      .from("traffic-sign-reports")
      .upload(objectPath, bytes, {
        contentType: fileCheck.detectedMime,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: "Gagal mengunggah foto ke Supabase Storage." },
        { status: 502 },
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from("traffic-sign-reports")
      .getPublicUrl(objectPath);

    const { data: inserted, error: insertError } = await supabase
      .from("sign_reports")
      .insert({
        sign_type: metaCheck.signType,
        vehicle_scope: metaCheck.vehicleScope,
        lat,
        lng,
        street_name: metaCheck.streetName,
        notes: metaCheck.notes,
        photo_path: objectPath,
        photo_url: publicUrlData.publicUrl,
        photo_mime: fileCheck.detectedMime,
        photo_size_bytes: bytes.length,
        status: "pending",
        confirmations_count: 1,
        removals_count: 0,
      })
      .select(
        "id, sign_type, vehicle_scope, lat, lng, street_name, notes, photo_url, status, confirmations_count, removals_count, created_at",
      )
      .single();

    if (insertError || !inserted) {
      return NextResponse.json(
        { error: "Gagal menyimpan laporan ke database." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        source: "supabase",
        report: {
          id: inserted.id,
          signType: inserted.sign_type,
          vehicleScope: inserted.vehicle_scope ?? "semua",
          lat: inserted.lat,
          lng: inserted.lng,
          streetName: inserted.street_name ?? "",
          notes: inserted.notes ?? "",
          photoUrl: inserted.photo_url,
          status: inserted.status,
          confirmationsCount: inserted.confirmations_count,
          removalsCount: inserted.removals_count ?? 0,
          createdAt: inserted.created_at,
        } satisfies SignReportRecord,
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: "Permintaan tidak valid." },
      { status: 400 },
    );
  }
}

export async function PATCH(request: Request) {
  if (isRateLimited(request, "report-vote", 30, 10 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Terlalu banyak suara. Coba lagi nanti." },
      { status: 429 },
    );
  }
  try {
    const body = (await request.json()) as {
      id?: string;
      action?: "confirm" | "flag_troll";
    };

    if (
      !body.id ||
      (body.action !== "confirm" && body.action !== "flag_troll")
    ) {
      return NextResponse.json(
        {
          error: "Parameter id dan action (confirm / flag_troll) wajib valid.",
        },
        { status: 400 },
      );
    }

    const supabase = getSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json({
        source: "local_demo",
        id: body.id,
        action: body.action,
      });
    }

    const { data: existing, error: fetchError } = await supabase
      .from("sign_reports")
      .select("id, confirmations_count, removals_count")
      .eq("id", body.id)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json(
        { error: "Laporan tidak ditemukan." },
        { status: 404 },
      );
    }

    const nextConfirmations =
      existing.confirmations_count + (body.action === "confirm" ? 1 : 0);
    const nextRemovals =
      (existing.removals_count ?? 0) + (body.action === "flag_troll" ? 1 : 0);
    const trust = computeReportTrust(nextConfirmations, nextRemovals);

    const { error: updateError } = await supabase
      .from("sign_reports")
      .update({
        confirmations_count: nextConfirmations,
        removals_count: nextRemovals,
        status: trust.status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", body.id);

    if (updateError) {
      return NextResponse.json(
        { error: "Gagal memperbarui rating laporan." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      source: "supabase",
      id: body.id,
      confirmationsCount: nextConfirmations,
      removalsCount: nextRemovals,
      status: trust.status,
      trustScore: trust.trustScore,
      confidencePercent: trust.confidencePercent,
    });
  } catch {
    return NextResponse.json(
      { error: "Permintaan rating tidak valid." },
      { status: 400 },
    );
  }
}
