import { NextResponse } from "next/server";
import {
  buildParkingReport,
  validateParkingReport,
} from "@/lib/parking-reports";

/**
 * Validasi otoritatif + penentuan zona dan vonis tarif di server.
 * Penyimpanan: mode local_demo (klien menyimpan di localStorage) selama Supabase belum dikonfigurasi.
 */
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
  const report = buildParkingReport(result.value, crypto.randomUUID());
  return NextResponse.json({ report, mode: "local_demo" }, { status: 201 });
}
