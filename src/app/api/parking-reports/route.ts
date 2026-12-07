import { NextResponse } from "next/server";
import {
  PARKING_REPORT_COLUMNS,
  buildParkingReport,
  nextReportStatus,
  reportToRow,
  rowToReport,
  validateParkingReport,
} from "@/lib/parking-reports";
import { isRateLimited } from "@/lib/rate-limit";
import {
  getSupabaseAdminClient,
  getSupabaseServerClient,
} from "@/lib/supabase";

/**
 * Laporan komunitas untuk tempat parkir dan tarif.
 * - Dengan Supabase (service role terpasang): disimpan bersama, mode "supabase".
 * - Tanpa itu: server hanya memvalidasi; klien menyimpan di perangkat, mode "local_demo".
 */

export async function GET() {
  const supabase = getSupabaseServerClient();
  if (!supabase) return NextResponse.json({ mode: "local_demo", reports: [] });

  const { data, error } = await supabase
    .from("parking_reports")
    .select(PARKING_REPORT_COLUMNS)
    .neq("status", "removed")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) return NextResponse.json({ mode: "local_demo", reports: [] });
  return NextResponse.json({
    mode: "supabase",
    reports: (data ?? []).map(rowToReport),
  });
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 },
    );
  }
  const result = validateParkingReport(body);
  if (!result.ok)
    return NextResponse.json({ error: result.message }, { status: 400 });
  if (isRateLimited(request, "post", 5, 10 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Terlalu banyak laporan. Coba lagi beberapa menit lagi." },
      { status: 429 },
    );
  }

  const report = buildParkingReport(result.value, crypto.randomUUID());
  const admin = getSupabaseAdminClient();
  if (!admin)
    return NextResponse.json({ report, mode: "local_demo" }, { status: 201 });

  const { error } = await admin
    .from("parking_reports")
    .insert(reportToRow(report));
  if (error) {
    return NextResponse.json(
      { error: "Laporan belum bisa disimpan. Coba lagi sebentar." },
      { status: 502 },
    );
  }
  return NextResponse.json({ report, mode: "supabase" }, { status: 201 });
}

export async function PATCH(request: Request) {
  let body: { id?: string; vote?: string };
  try {
    body = (await request.json()) as { id?: string; vote?: string };
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 },
    );
  }
  if (!body.id || (body.vote !== "confirm" && body.vote !== "remove")) {
    return NextResponse.json(
      { error: "Parameter id dan vote (confirm / remove) wajib valid." },
      { status: 400 },
    );
  }
  if (isRateLimited(request, "vote", 30, 10 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Terlalu banyak suara. Coba lagi nanti." },
      { status: 429 },
    );
  }

  const admin = getSupabaseAdminClient();
  if (!admin)
    return NextResponse.json({
      mode: "local_demo",
      id: body.id,
      vote: body.vote,
    });

  const { data: existing, error: readError } = await admin
    .from("parking_reports")
    .select(PARKING_REPORT_COLUMNS)
    .eq("id", body.id)
    .neq("status", "removed")
    .single();
  if (readError || !existing) {
    return NextResponse.json(
      { error: "Laporan tidak ditemukan." },
      { status: 404 },
    );
  }

  const confirmations =
    Number(existing.confirmations_count) + (body.vote === "confirm" ? 1 : 0);
  const removals =
    Number(existing.removals_count) + (body.vote === "remove" ? 1 : 0);
  const status = nextReportStatus(confirmations, removals);
  const { data: updated, error } = await admin
    .from("parking_reports")
    .update({
      confirmations_count: confirmations,
      removals_count: removals,
      status,
    })
    .eq("id", body.id)
    .neq("status", "removed")
    .select(PARKING_REPORT_COLUMNS)
    .single();
  if (error || !updated) {
    return NextResponse.json(
      { error: "Suara belum bisa disimpan." },
      { status: 502 },
    );
  }
  return NextResponse.json({ mode: "supabase", report: rowToReport(updated) });
}
