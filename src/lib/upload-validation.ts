import { isWithinBandungBounds } from "./geo";
import { cleanText } from "@/lib/text";
import { validateSignExtent } from "@/lib/sign-extent";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const SIGN_TYPES = [
  "p_coret",
  "s_coret",
  "rawan_derek",
  "jukir_liar",
] as const;

export type SignType = (typeof SIGN_TYPES)[number];

export const VEHICLE_SCOPES = ["semua", "motor", "mobil"] as const;
export type VehicleScope = (typeof VEHICLE_SCOPES)[number];

export type ReportStatus = "pending" | "verified" | "needs_review" | "removed";

export interface ReportTrustSummary {
  trustScore: number;
  status: Exclude<ReportStatus, "removed">;
  confidencePercent: number;
}

/**
 * Computes anti-troll trust score & status from community upvotes/downvotes.
 * - Verified when upvotes >= 3 and net score >= 2
 * - Needs review when downvotes >= 3 and net score <= -2
 */
export function computeReportTrust(
  confirmationsCount: number,
  removalsCount: number,
): ReportTrustSummary {
  const up = Math.max(0, Math.floor(confirmationsCount));
  const down = Math.max(0, Math.floor(removalsCount));
  const total = up + down;
  const trustScore = up - down;
  const confidencePercent = total === 0 ? 50 : Math.round((up / total) * 100);

  let status: ReportTrustSummary["status"] = "pending";
  if (down >= 3 && trustScore <= -2) {
    status = "needs_review";
  } else if (up >= 3 && trustScore >= 2) {
    status = "verified";
  }

  return { trustScore, status, confidencePercent };
}

export type UploadValidationResult =
  | {
      ok: true;
      detectedMime: AllowedImageMime;
      extension: "jpg" | "png" | "webp";
    }
  | {
      ok: false;
      code:
        | "EMPTY_FILE"
        | "FILE_TOO_LARGE"
        | "INVALID_MIME_TYPE"
        | "INVALID_MAGIC_BYTES";
      message: string;
    };

function detectImageMagicBytes(bytes: Uint8Array): AllowedImageMime | null {
  // JPEG: FF D8 FF
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

const MIME_TO_EXTENSION: Record<AllowedImageMime, "jpg" | "png" | "webp"> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/**
 * Validates uploaded image bytes for size limit (max 2 MB), MIME allowlist,
 * and file magic bytes to prevent extension/Content-Type spoofing.
 */
export function validateImageUpload(
  bytes: Uint8Array,
  declaredMime: string,
): UploadValidationResult {
  if (bytes.length === 0) {
    return {
      ok: false,
      code: "EMPTY_FILE",
      message: "File foto kosong (0 byte).",
    };
  }

  if (bytes.length > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      code: "FILE_TOO_LARGE",
      message: "Ukuran foto maksimal 2 MB.",
    };
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.includes(declaredMime as AllowedImageMime)) {
    return {
      ok: false,
      code: "INVALID_MIME_TYPE",
      message: "Format foto harus JPG, PNG, atau WebP.",
    };
  }

  const detectedMime = detectImageMagicBytes(bytes);
  if (!detectedMime) {
    return {
      ok: false,
      code: "INVALID_MAGIC_BYTES",
      message: "Isi file tidak valid atau bukan gambar JPG/PNG/WebP asli.",
    };
  }

  return {
    ok: true,
    detectedMime,
    extension: MIME_TO_EXTENSION[detectedMime],
  };
}

export interface ReportMetadataInput {
  signType: string;
  vehicleScope?: string;
  lat: number;
  lng: number;
  streetName?: string;
  notes?: string;
  headingDeg?: unknown;
  extentM?: unknown;
  amountCharged?: unknown;
}

export function validateReportMetadata(input: ReportMetadataInput):
  | {
      ok: true;
      signType: SignType;
      vehicleScope: VehicleScope;
      streetName: string;
      notes: string;
      headingDeg: number | null;
      extentM: number | null;
      amountCharged: number | null;
    }
  | { ok: false; message: string } {
  if (!SIGN_TYPES.includes(input.signType as SignType)) {
    return { ok: false, message: "Jenis rambu/laporan tidak valid." };
  }

  const rawScope = input.vehicleScope ?? "semua";
  if (!VEHICLE_SCOPES.includes(rawScope as VehicleScope)) {
    return {
      ok: false,
      message: "Pilihan kendaraan harus semua, motor, atau mobil.",
    };
  }

  if (!isWithinBandungBounds(input.lat, input.lng)) {
    return {
      ok: false,
      message: "Koordinat geo-tag harus berada di wilayah Kota Bandung.",
    };
  }

  const extent = validateSignExtent(
    input.signType,
    input.headingDeg,
    input.extentM,
  );
  if (!extent.ok) return { ok: false, message: extent.message };

  const amount = validateAmountCharged(input.signType, input.amountCharged);
  if (!amount.ok) return { ok: false, message: amount.message };

  const streetName = cleanText(input.streetName, 120);
  const notes = cleanText(input.notes, 300);

  return {
    ok: true,
    signType: input.signType as SignType,
    vehicleScope: rawScope as VehicleScope,
    streetName,
    notes,
    headingDeg: extent.headingDeg,
    extentM: extent.extentM,
    amountCharged: amount.amountCharged,
  };
}

export const MAX_AMOUNT_CHARGED = 1_000_000;

/** Jumlah yang ditagih (rupiah) hanya berlaku untuk laporan jukir liar; kosong menjadi null. */
export function validateAmountCharged(
  signType: string,
  raw: unknown,
): { ok: true; amountCharged: number | null } | { ok: false; message: string } {
  if (signType !== "jukir_liar") return { ok: true, amountCharged: null };
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    return { ok: true, amountCharged: null };
  }
  const text = String(raw).trim();
  const value = Number(text);
  if (
    !/^\d+$/.test(text) ||
    !Number.isSafeInteger(value) ||
    value > MAX_AMOUNT_CHARGED
  ) {
    return {
      ok: false,
      message: `Jumlah tagihan harus bilangan bulat rupiah 0 sampai ${MAX_AMOUNT_CHARGED.toLocaleString("id-ID")}.`,
    };
  }
  return { ok: true, amountCharged: value };
}
