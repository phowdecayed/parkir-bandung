/**
 * Jangkauan larangan rambu P coret / S coret.
 * Permenhub PM 13/2014 Pasal 42 ayat 3: larangan parkir dan berhenti berlaku 30 m dari titik
 * rambu searah lalu lintas, atau sesuai angka di papan tambahan.
 */
export const DEFAULT_SIGN_EXTENT_M = 30;
export const MIN_SIGN_EXTENT_M = 5;
export const MAX_SIGN_EXTENT_M = 500;

export const HEADING_OPTIONS = [
  { deg: 0, label: "Utara" },
  { deg: 45, label: "Timur laut" },
  { deg: 90, label: "Timur" },
  { deg: 135, label: "Tenggara" },
  { deg: 180, label: "Selatan" },
  { deg: 225, label: "Barat daya" },
  { deg: 270, label: "Barat" },
  { deg: 315, label: "Barat laut" },
] as const;

const EARTH_RADIUS_M = 6371008.8;

/** Titik [lng, lat] sejauh `meters` dari titik awal ke arah `headingDeg` (0 = utara, searah jarum jam). */
export function destinationPoint(
  lat: number,
  lng: number,
  headingDeg: number,
  meters: number,
): [number, number] {
  const rad = Math.PI / 180;
  const d = meters / EARTH_RADIUS_M;
  const brng = headingDeg * rad;
  const lat1 = lat * rad;
  const lng1 = lng * rad;
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(d) +
      Math.cos(lat1) * Math.sin(d) * Math.cos(brng),
  );
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(d) * Math.cos(lat1),
      Math.cos(d) - Math.sin(lat1) * Math.sin(lat2),
    );
  return [lng2 / rad, lat2 / rad];
}

export interface SignExtentInput {
  signType: string;
  lat: number;
  lng: number;
  headingDeg?: number | null;
  extentM?: number | null;
}

/** Garis [awal, akhir] jangkauan larangan; null bila bukan rambu parkir/stop atau arah belum diisi. */
export function signExtentLine(
  r: SignExtentInput,
): [[number, number], [number, number]] | null {
  if (r.signType !== "p_coret" && r.signType !== "s_coret") return null;
  if (r.headingDeg === null || r.headingDeg === undefined) return null;
  const meters = r.extentM ?? DEFAULT_SIGN_EXTENT_M;
  return [[r.lng, r.lat], destinationPoint(r.lat, r.lng, r.headingDeg, meters)];
}

export type SignExtentResult =
  | { ok: true; headingDeg: number | null; extentM: number | null }
  | { ok: false; message: string };

/** Validasi arah dan jarak dari formulir. Kosong berarti tidak diisi. */
export function validateSignExtent(
  signType: string,
  rawHeading: unknown,
  rawExtent: unknown,
): SignExtentResult {
  const blank = (v: unknown) => v === null || v === undefined || v === "";
  if (signType !== "p_coret" && signType !== "s_coret")
    return { ok: true, headingDeg: null, extentM: null };
  if (blank(rawHeading)) return { ok: true, headingDeg: null, extentM: null };

  const heading = Number(rawHeading);
  if (!Number.isInteger(heading) || heading < 0 || heading > 359)
    return { ok: false, message: "Arah rambu harus 0 sampai 359 derajat." };

  if (blank(rawExtent)) return { ok: true, headingDeg: heading, extentM: null };
  const extent = Number(rawExtent);
  if (
    !Number.isInteger(extent) ||
    extent < MIN_SIGN_EXTENT_M ||
    extent > MAX_SIGN_EXTENT_M
  )
    return {
      ok: false,
      message: `Jarak papan tambahan harus ${MIN_SIGN_EXTENT_M} sampai ${MAX_SIGN_EXTENT_M} meter.`,
    };
  return { ok: true, headingDeg: heading, extentM: extent };
}
