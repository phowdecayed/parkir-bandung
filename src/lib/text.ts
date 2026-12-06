/** Buang karakter kontrol dan rapikan spasi; pelindung XSS utama tetap pengodean keluaran (tanpa innerHTML). */
const CONTROL_CHARS = new RegExp(
  "[\\u0000-\\u001F\\u007F-\\u009F\\u200B-\\u200F\\u2028-\\u202E\\u2066-\\u2069]",
  "g",
);

export function cleanText(input: unknown, maxLength: number): string {
  return String(input ?? "")
    .replace(CONTROL_CHARS, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}
