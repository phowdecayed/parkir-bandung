/**
 * Pembatas laju per IP dalam memori. Berlaku per instans serverless, jadi hanya peredam
 * penyalahgunaan, bukan jaminan; untuk perlindungan penuh pakai Vercel Firewall rate limit.
 */
const hits = new Map<string, number[]>();

export function isRateLimited(
  request: Request,
  bucket: string,
  max: number,
  windowMs: number,
): boolean {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 2000) hits.clear();
  return recent.length > max;
}
