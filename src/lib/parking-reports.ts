import { cleanText } from "@/lib/text";
import { BANDUNG_ZONES } from "@/data/bandung-seed";
import { detectZoneAtPoint, isWithinBandungBounds } from "@/lib/geo";
import type { ReportStatus } from "@/lib/upload-validation";
import {
  formatHourlyTariff,
  formatTariffRange,
  getOffStreetTariffSchedule,
  type HourlyTariff,
  type OffStreetTariffSchedule,
  ZONE_METADATA,
  type VehicleType,
  type ZoneId,
} from "@/lib/regulations";

/** "new_place": warga melaporkan tempat parkir; "tariff_mismatch": tarif yang ditagih tidak sesuai. */
export type ParkingReportKind = "new_place" | "tariff_mismatch";
export type PlaceKind = "gedung" | "pelataran" | "tepi_jalan" | "informal";
export type FeeKind = "paid" | "free" | "unknown";
export type TariffVerdict =
  "sesuai" | "melebihi" | "gratis" | "belum_ada_tarif" | "tidak_resmi";

export const PLACE_KIND_LABEL: Record<PlaceKind, string> = {
  gedung: "Gedung / basement parkir",
  pelataran: "Pelataran / lahan parkir",
  tepi_jalan: "Tepi jalan (TPE)",
  informal: "Parkir informal / tanpa izin jelas",
};

export const FEE_LABEL: Record<FeeKind, string> = {
  paid: "Berbayar",
  free: "Gratis",
  unknown: "Belum tahu",
};

export const VERDICT_LABEL: Record<TariffVerdict, string> = {
  sesuai: "Sesuai acuan",
  melebihi: "Melebihi acuan",
  gratis: "Gratis",
  belum_ada_tarif: "Tarif belum dilaporkan",
  tidak_resmi: "Tidak ada tarif resmi",
};

export interface ParkingReport {
  id: string;
  kind: ParkingReportKind;
  name: string;
  placeKind: PlaceKind;
  lat: number;
  lng: number;
  zoneId: ZoneId | null;
  fee: FeeKind;
  /** Tarif per jam yang dilaporkan warga (Rp), null bila tidak diisi. */
  motorRate: number | null;
  mobilRate: number | null;
  /** Untuk tariff_mismatch: id & nama tempat yang dilaporkan. */
  spotId?: string;
  verdict: TariffVerdict;
  notes: string;
  confirmationsCount: number;
  removalsCount: number;
  status: ReportStatus;
  createdAt: string;
}

export interface TariffReference extends HourlyTariff {
  basis: string;
}

/**
 * Tarif acuan per jam:
 * - tepi jalan: tarif zona Perda Kota Bandung 2/2025;
 * - gedung/pelataran: tarif sesuai jadwal berlaku dan golongan fasilitas;
 * - informal: tidak ada acuan resmi.
 */
export function referenceTariff(
  zoneId: ZoneId | null,
  placeKind: PlaceKind,
  vehicle: VehicleType,
  { name = "", schedule = getOffStreetTariffSchedule() }: {
    name?: string;
    schedule?: OffStreetTariffSchedule;
  } = {},
): TariffReference | null {
  if (placeKind === "informal") return null;
  if (placeKind === "tepi_jalan") {
    if (!zoneId) return null;
    const zone = ZONE_METADATA[zoneId];
    const rate =
      vehicle === "motor" ? zone.motorRatePerHour : zone.mobilRatePerHour;
    return { min: rate, max: rate, basis: "Perda Kota Bandung No. 2/2025" };
  }
  const rates = facilityGroupByName(name) ? schedule.specialFacility : schedule.general;
  return { ...rates[vehicle], basis: schedule.basis };
}

export function formatParkingSpotTariff(
  spot: ParkingSpot,
  vehicle: VehicleType,
  schedule: OffStreetTariffSchedule,
): string {
  if (spot.isFree) return "Gratis";

  const [min, max] = vehicle === "motor"
    ? [spot.motorRateMin, spot.motorRateMax]
    : [spot.mobilRateMin, spot.mobilRateMax];
  if (spot.tariffKnown !== false && max > 0) {
    return formatTariffRange(min, max);
  }

  const reference = referenceTariff(spot.zoneId, spotPlaceKind(spot), vehicle, {
    name: spot.name,
    schedule,
  });
  return reference
    ? `Acuan ${formatHourlyTariff(reference)}`
    : "Tarif belum diketahui";
}

export function evaluateTariff(
  input: {
    zoneId: ZoneId | null;
    placeKind: PlaceKind;
    fee: FeeKind;
    motorRate: number | null;
    mobilRate: number | null;
    name?: string;
  },
  schedule = getOffStreetTariffSchedule(),
): TariffVerdict {
  if (input.fee === "free") return "gratis";
  if (input.fee === "unknown") return "belum_ada_tarif";
  if (input.motorRate === null && input.mobilRate === null)
    return "belum_ada_tarif";
  if (input.placeKind === "informal") return "tidak_resmi";

  const checks: Array<[number | null, VehicleType]> = [
    [input.motorRate, "motor"],
    [input.mobilRate, "mobil"],
  ];
  for (const [rate, vehicle] of checks) {
    if (rate === null) continue;
    const ref = referenceTariff(input.zoneId, input.placeKind, vehicle, {
      name: input.name,
      schedule,
    });
    if (ref && rate > ref.max) return "melebihi";
  }
  return "sesuai";
}

/** Zona parkir sebuah koordinat (null bila di luar Kota Bandung). */
export function zoneIdAt(lat: number, lng: number): ZoneId | null {
  return detectZoneAtPoint(lat, lng, BANDUNG_ZONES)?.id ?? null;
}

export interface ParkingReportInput {
  kind: ParkingReportKind;
  name: string;
  placeKind: PlaceKind;
  lat: number;
  lng: number;
  fee: FeeKind;
  motorRate: number | null;
  mobilRate: number | null;
  spotId?: string;
  notes: string;
}

const PLACE_KINDS = Object.keys(PLACE_KIND_LABEL) as PlaceKind[];
const FEE_KINDS = Object.keys(FEE_LABEL) as FeeKind[];
const MAX_RATE = 200_000;

export type ParkingReportValidation =
  { ok: true; value: ParkingReportInput } | { ok: false; message: string };

function cleanRate(raw: unknown): number | null | "invalid" {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > MAX_RATE || !Number.isInteger(n))
    return "invalid";
  return n;
}

/** Dipakai server (otoritatif) dan klien (pratinjau) agar aturannya sama. */
export function validateParkingReport(
  raw: Record<string, unknown>,
): ParkingReportValidation {
  const kind =
    raw.kind === "tariff_mismatch"
      ? "tariff_mismatch"
      : raw.kind === "new_place"
        ? "new_place"
        : null;
  if (!kind) return { ok: false, message: "Jenis laporan tidak valid." };

  const name = cleanText(raw.name, 200);
  if (name.length < 3 || name.length > 80) {
    return { ok: false, message: "Nama tempat parkir 3–80 karakter." };
  }
  const placeKind = String(raw.placeKind ?? "") as PlaceKind;
  if (!PLACE_KINDS.includes(placeKind))
    return { ok: false, message: "Jenis tempat parkir tidak valid." };
  const fee = String(raw.fee ?? "") as FeeKind;
  if (!FEE_KINDS.includes(fee))
    return { ok: false, message: "Pilih berbayar, gratis, atau belum tahu." };

  const lat = Number(raw.lat);
  const lng = Number(raw.lng);
  if (!isWithinBandungBounds(lat, lng)) {
    return {
      ok: false,
      message: "Lokasi harus berada di dalam batas Kota Bandung.",
    };
  }

  const motorRate = cleanRate(raw.motorRate);
  const mobilRate = cleanRate(raw.mobilRate);
  if (motorRate === "invalid" || mobilRate === "invalid") {
    return {
      ok: false,
      message: `Tarif harus bilangan bulat Rp0–${MAX_RATE.toLocaleString("id-ID")}.`,
    };
  }
  if (fee !== "paid" && (motorRate !== null || mobilRate !== null)) {
    return { ok: false, message: "Tarif hanya diisi untuk parkir berbayar." };
  }
  if (kind === "tariff_mismatch") {
    if (fee !== "paid" || (motorRate === null && mobilRate === null)) {
      return {
        ok: false,
        message:
          "Laporan tarif wajib mengisi tarif yang ditagih (motor dan/atau mobil).",
      };
    }
    if (!raw.spotId)
      return {
        ok: false,
        message: "Tempat parkir yang dilaporkan tidak ditemukan.",
      };
  }

  const notesRaw = String(raw.notes ?? "");
  if (notesRaw.length > 600)
    return { ok: false, message: "Catatan maksimal 300 karakter." };
  const notes = cleanText(notesRaw, 300);

  return {
    ok: true,
    value: {
      kind,
      name,
      placeKind,
      lat,
      lng,
      fee,
      motorRate,
      mobilRate,
      spotId: raw.spotId ? String(raw.spotId) : undefined,
      notes,
    },
  };
}

/** Membentuk laporan lengkap (zona + vonis tarif dihitung di sisi server). */
export function buildParkingReport(
  input: ParkingReportInput,
  id: string,
): ParkingReport {
  const zoneId = zoneIdAt(input.lat, input.lng);
  const createdAt = new Date();
  return {
    id,
    kind: input.kind,
    name: input.name,
    placeKind: input.placeKind,
    lat: input.lat,
    lng: input.lng,
    zoneId,
    fee: input.fee,
    motorRate: input.motorRate,
    mobilRate: input.mobilRate,
    spotId: input.spotId,
    verdict: evaluateTariff(
      { ...input, zoneId },
      getOffStreetTariffSchedule(createdAt.getTime()),
    ),
    notes: input.notes,
    confirmationsCount: 1,
    removalsCount: 0,
    status: "pending",
    createdAt: createdAt.toISOString(),
  };
}

import type { ParkingCategory, ParkingSpot } from "@/lib/geo";

const COMMUNITY_CATEGORY: Record<PlaceKind, ParkingCategory> = {
  gedung: "osm_building",
  pelataran: "osm_lot",
  tepi_jalan: "osm_street",
  informal: "osm_lot",
};

/** Laporan tempat baru yang masih publik ditampilkan sebagai titik parkir di peta. */
export function communitySpotFromReport(r: ParkingReport): ParkingSpot | null {
  if (r.kind !== "new_place" || r.status === "removed" || !r.zoneId)
    return null;
  const paid = r.fee === "paid";
  const known = paid && (r.motorRate !== null || r.mobilRate !== null);
  const reportLabel = {
    verified: "Dikonfirmasi komunitas",
    pending: "Laporan warga, belum dikonfirmasi",
    needs_review: "Laporan warga, perlu ditinjau",
  }[r.status];
  return {
    id: `community-${r.id}`,
    name: r.name,
    category: COMMUNITY_CATEGORY[r.placeKind],
    zoneId: r.zoneId,
    address: `${PLACE_KIND_LABEL[r.placeKind]} · laporan warga`,
    lat: r.lat,
    lng: r.lng,
    motorRateMin: r.motorRate ?? 0,
    motorRateMax: r.motorRate ?? 0,
    mobilRateMin: r.mobilRate ?? 0,
    mobilRateMax: r.mobilRate ?? 0,
    isVerified: false,
    legalBasis: reportLabel,
    notes: r.notes || undefined,
    source: "community",
    tariffKnown: known,
    isFree: r.fee === "free",
  };
}

/** Status laporan dari jumlah suara; dipakai server dan klien agar konsisten. */
export function nextReportStatus(
  confirmations: number,
  removals: number,
): Exclude<ReportStatus, "removed"> {
  if (removals >= 3 && removals > confirmations) return "needs_review";
  if (confirmations >= 3) return "verified";
  return "pending";
}

export const PARKING_REPORT_COLUMNS =
  "id, kind, name, place_kind, lat, lng, zone_id, fee, motor_rate, mobil_rate, spot_id, verdict, notes, confirmations_count, removals_count, status, created_at";

export function reportToRow(r: ParkingReport) {
  return {
    id: r.id,
    kind: r.kind,
    name: r.name,
    place_kind: r.placeKind,
    lat: r.lat,
    lng: r.lng,
    zone_id: r.zoneId,
    fee: r.fee,
    motor_rate: r.motorRate,
    mobil_rate: r.mobilRate,
    spot_id: r.spotId ?? null,
    verdict: r.verdict,
    notes: r.notes,
    confirmations_count: r.confirmationsCount,
    removals_count: r.removalsCount,
    status: r.status,
    created_at: r.createdAt,
  };
}

export function rowToReport(row: Record<string, unknown>): ParkingReport {
  return {
    id: String(row.id),
    kind: row.kind as ParkingReportKind,
    name: String(row.name),
    placeKind: row.place_kind as PlaceKind,
    lat: Number(row.lat),
    lng: Number(row.lng),
    zoneId: (row.zone_id as ZoneId | null) ?? null,
    fee: row.fee as FeeKind,
    motorRate: row.motor_rate === null ? null : Number(row.motor_rate),
    mobilRate: row.mobil_rate === null ? null : Number(row.mobil_rate),
    spotId: row.spot_id ? String(row.spot_id) : undefined,
    verdict: row.verdict as TariffVerdict,
    notes: String(row.notes ?? ""),
    confirmationsCount: Number(row.confirmations_count),
    removalsCount: Number(row.removals_count),
    status: row.status as ParkingReport["status"],
    createdAt: String(row.created_at),
  };
}

/** Sumber titik parkir yang ditampilkan ke pengguna. */
export const SPOT_SOURCE_LABEL = {
  community: "Laporan Wargi",
  osm: "OpenStreetMap",
  dishub: "Dishub Kota Bandung",
} as const;

export function spotSourceLabel(source: ParkingSpot["source"]): string {
  return SPOT_SOURCE_LABEL[source ?? "osm"];
}

/** Label singkat jenis tempat parkir untuk badge dan filter. */
export const PLACE_KIND_SHORT: Record<PlaceKind, string> = {
  gedung: "Gedung parkir",
  pelataran: "Pelataran parkir",
  tepi_jalan: "Tepi jalan",
  informal: "Informal",
};

const KIND_BY_CATEGORY: Record<ParkingCategory, PlaceKind> = {
  off_street_mall: "gedung",
  off_street_building: "gedung",
  off_street_lot: "pelataran",
  on_street_tpe: "tepi_jalan",
  on_street_official: "tepi_jalan",
  osm_building: "gedung",
  osm_lot: "pelataran",
  osm_street: "tepi_jalan",
};

/** Jenis tempat parkir menurut Perwal 121/2022 Pasal 1: tepi jalan umum, gedung parkir, pelataran parkir. */
export function spotPlaceKind(spot: ParkingSpot): PlaceKind {
  return KIND_BY_CATEGORY[spot.category] ?? "pelataran";
}

/** Lingkungan khusus yang punya golongan tarif sendiri (Perwal 121/2022 Pasal 4 ayat 1 huruf b). */
export type FacilityGroup = "simpul" | "pendidikan" | "kesehatan";

export const FACILITY_GROUP_LABEL: Record<FacilityGroup, string> = {
  simpul: "Simpul transportasi",
  pendidikan: "Satuan pendidikan",
  kesehatan: "Fasilitas kesehatan",
};

const FACILITY_PATTERNS: [FacilityGroup, RegExp][] = [
  ["simpul", /\b(terminal|stasiun|bandara|bandar udara)\b/i],
  [
    "pendidikan",
    /\b(universitas|institut|politeknik|sekolah|kampus|sma|smp|smk|itb|upi|unpad|unisba|unpar)\b/i,
  ],
  ["kesehatan", /\b(rumah sakit|rsud|rsu|rs|klinik|puskesmas)\b/i],
];

/** Dikenali dari nama tempat; hanya untuk gedung dan pelataran (di luar badan jalan). */
export function spotFacilityGroup(spot: ParkingSpot): FacilityGroup | null {
  if (spotPlaceKind(spot) === "tepi_jalan") return null;
  return facilityGroupByName(spot.name);
}

function facilityGroupByName(name: string): FacilityGroup | null {
  for (const [group, pattern] of FACILITY_PATTERNS) {
    if (pattern.test(name)) return group;
  }
  return null;
}
