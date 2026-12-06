/**
 * Menyaring lahan parkir OpenStreetMap milik usaha kecil (SPBU, minimarket, restoran cepat saji,
 * bank, ruko) yang hanya untuk pelanggan dan bukan tujuan parkir umum. Tempat tujuan besar
 * (mal, stasiun, terminal, rumah sakit, pasar, hotel, kampus, gedung parkir) selalu dipertahankan
 * walau OSM menandainya access=customers, karena pengunjungnya memang membayar parkir di sana.
 */

const KEEP_PATTERNS: RegExp[] = [
  /\b(mall|mal|plaza|plasa|square|walk|city|trade center|tc|itc)\b/i,
  /\b(stasiun|terminal|bandara|bandar udara)\b/i,
  /\b(rs|rsud|rsu|rumah sakit|hospital|klinik utama)\b/i,
  /\b(pasar|market|sinpasa|borma|lotte|hypermart|transmart|superindo)\b/i,
  /\b(hotel|hilton|horison|aston|ibis|mercure|savoy|grand)\b/i,
  /\b(universitas|institut|kampus|itb|upi|unpar|unisba|telkom university|isbi|uin)\b/i,
  /\b(gedung|parking (building|garage)|parkir (utara|selatan|timur|barat|sipil|sabuga))\b/i,
  /\b(paris van java|paskal 23|summarecon|cihampelas walk|tenth avenue|trans studio)\b/i,
];

const SMALL_BUSINESS_PATTERNS: RegExp[] = [
  /\b(spbu|shell|vivo|pertamina|bp|total energies)\b/i,
  /\b(mcdonald'?s|kfc|starbucks|richeese|j\.?co|koat|bebek|nangkring|momoyo|phd|warteg|soto|warung|kaleyo)\b/i,
  /\b(indomaret|alfamart|alfamidi|family ?mart|yomart|o!save|amandamart)\b/i,
  /\b(bank|bri|bni|bsi|bca|mandiri|mega|sinarmas|atm|mutiara finance|b-quik|raja auto|planet ban)\b/i,
  /\b(ruko|ruko[a-z]*|apotik|apotek|laundry|cargo|j&t|maxprint|klinik|dr\.)\b/i,
  /\b(commercial|kost|rest area)\b/i,
];

const PUBLIC_ACCESS = new Set(["", "yes", "permissive"]);

export interface OsmLotInfo {
  name: string;
  access: string;
  parking: string;
  /** Tempat terdekat dari pencarian terbalik; hanya dipakai untuk lahan tanpa nama. */
  near?: string;
}

/**
 * true bila lahan sebaiknya disembunyikan. Aturan:
 * - nama yang cocok dengan kata kunci tempat tujuan besar: selalu tampil;
 * - parkir bertingkat atau bawah tanah: selalu tampil;
 * - nama yang cocok dengan usaha kecil dan akses bukan jelas-jelas publik: sembunyikan;
 * - tanpa nama: sembunyikan bila khusus pelanggan, atau bila akses tidak dinyatakan publik dan
 *   tempat terdekatnya usaha kecil;
 * - sisanya tampil.
 */
export function isSmallBusinessLot({
  name,
  access,
  parking,
  near,
}: OsmLotInfo): boolean {
  if (parking === "multi-storey" || parking === "underground") return false;
  if (name && KEEP_PATTERNS.some((p) => p.test(name))) return false;
  if (!name) {
    if (!PUBLIC_ACCESS.has(access)) return true;
    // Lahan tanpa nama di samping minimarket, SPBU, dll. dan tidak ditandai publik: milik usaha itu.
    return (
      access === "" &&
      !!near &&
      !KEEP_PATTERNS.some((p) => p.test(near)) &&
      SMALL_BUSINESS_PATTERNS.some((p) => p.test(near))
    );
  }
  if (access === "yes" || access === "permissive") return false;
  return SMALL_BUSINESS_PATTERNS.some((p) => p.test(name));
}
