# Berkontribusi

Terima kasih sudah membantu. Proyek ini bergantung pada data yang akurat, jadi koreksi data sama berharganya dengan kode.

## Cara membantu

- **Koreksi data:** tarif, zona, atau lokasi parkir yang keliru. Sertakan sumber (tautan peraturan, foto papan tarif, atau tautan OpenStreetMap).
- **Laporan bug:** buka issue dengan langkah mereproduksi, peramban, dan tangkapan layar.
- **Kode:** buka issue dulu untuk perubahan besar agar arahnya sepakat.

## Menjalankan lokal

```bash
npm install --legacy-peer-deps
npm run dev
```

Proyek memakai Next.js 16 (App Router), React 19, TypeScript, Tailwind v4, dan MapLibre GL. Next.js 16 punya perubahan yang melanggar kompatibilitas; baca `node_modules/next/dist/docs/` sebelum menulis kode yang bergantung pada API Next.js.

## Sebelum membuka pull request

```bash
npx tsc --noEmit
npm run lint
npm test
```

Ketiganya harus lolos. Tambahkan tes untuk logika baru di `src/lib/__tests__/`.

## Panduan kode

- Bahasa antarmuka dan komentar: Bahasa Indonesia dengan ejaan lengkap. Identitas kode tetap dalam bahasa Inggris.
- Jangan menulis tarif atau zona dari ingatan. Letakkan di `src/lib/regulations.ts` dengan dasar hukumnya.
- Data yang belum terverifikasi harus tampil sebagai belum terverifikasi, bukan angka pasti.
- Hindari warna teks dengan kontras di bawah 4,5:1, target sentuh di bawah 44 px pada layar sentuh, dan label huruf kapital berjarak.
- Komponen UI memakai shadcn (basis `ui-sdk`) di `src/components/ui/`.
- Aturan lint `react-hooks/set-state-in-effect` dan `react-hooks/refs` aktif: turunkan state dari props, jangan set state sinkron di effect.

## Commit dan pull request

- Satu perubahan logis per commit; pesan commit singkat dan jelas dalam bahasa Indonesia atau Inggris.
- Jelaskan apa yang berubah dan alasannya, serta cara Anda mengujinya.
- Perubahan tampilan: lampirkan tangkapan layar desktop dan mobile.

## Data OpenStreetMap

Untuk menambah atau memperbaiki data parkir yang bersumber dari OSM, sunting langsung di OpenStreetMap lalu jalankan ulang `scripts/build-osm-parking.py`. Jangan menyalin data dari sumber berlisensi tidak kompatibel.

## Lisensi

Dengan berkontribusi, Anda setuju kontribusi dilisensikan di bawah [MIT](LICENSE).
