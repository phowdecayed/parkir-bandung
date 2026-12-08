# Parkir Bandung

Peta interaktif untuk mencari parkir di Kota Bandung: tempat parkir terdekat dari tujuan, tarif acuan menurut zona, rute berkendara dan jalan kaki, serta pelaporan komunitas (rambu larangan, tempat parkir baru, tarif yang tidak sesuai).

> Status: MVP. Data tarif dan zona berasal dari regulasi dan data terbuka yang dirangkum di sini. Verifikasi ke sumber resmi sebelum dijadikan rujukan hukum.

## Fitur

- **Alur perjalanan:** asal (GPS atau cari lokasi) → berkendara (motor/mobil) → parkir → jalan kaki → tujuan. Rute jalan kaki mengikuti jalur pejalan kaki, bukan garis lurus.
- **Parkir terdekat:** sekitar 340 titik dari OpenStreetMap (lahan minimarket, SPBU, bank, dan ruko disaring), disaring menurut jenis kendaraan dan jenis tempat. Tarif yang belum terverifikasi ditandai jelas, tidak dibuat-buat.
- **Zonasi seluruh kota:** wilayah dibatasi batas administratif Kota Bandung. Zona (Pusat, Penyangga, Pinggiran) ditentukan dari ruas jalan resmi, lalu dari kelurahan.
- **Koridor larangan:** garis larangan parkir/berhenti mengikuti geometri jalan OpenStreetMap.
- **Pelaporan komunitas:** lapor rambu P/S coret, lapor tempat parkir baru (berbayar atau gratis, dengan cek zona dan kewajaran tarif), dan lapor tarif yang tidak sesuai. Laporan masuk ke feed dengan voting "Akurat" atau "Hoaks".
- **Peta:** legenda vertikal dan skala grafis yang akurat terhadap zoom dan lintang.

## Landasan regulasi

| Ruang lingkup                      | Dasar                                                         |
| ---------------------------------- | ------------------------------------------------------------- |
| Parkir tepi jalan (tarif per zona) | Perda Kota Bandung No. 2 Tahun 2025                           |
| Parkir di luar badan jalan         | [Kepwal 551/Kep.155-Dishub/2023](https://jdih.bandung.go.id/index.php/media/38b480da-b764-4d52-9f9b-1c95e11d96fc#page=6) hingga 25 Desember 2026, lalu Perwal Kota Bandung No. 50 Tahun 2026 mulai 26 Desember 2026 pukul 00.00 WIB |
| Larangan parkir dan berhenti       | UU No. 22 Tahun 2009 dan Perda Kota Bandung No. 12 Tahun 2024 |

Konstanta tarif ada di `src/lib/regulations.ts`.

## Sumber data

- Peta dasar, titik parkir, batas kota, dan geometri jalan: © kontributor [OpenStreetMap](https://www.openstreetmap.org/copyright) (ODbL).
- Daftar ruas dan posisi parkir tepi jalan: [Open Data Kota Bandung](https://opendata.bandung.go.id/dataset/lokasi-parkir-di-kota-bandung-2). Untuk memperbarui pin, jalankan `python3 scripts/build-dishub-street-parking.py <CSV-atau-ZIP> <JSON-Overpass>`. Skrip menempatkan pin perkiraan di tengah ruas atau segmen yang cocok dengan jaringan jalan OSM. Baris yang koordinatnya belum ditemukan tetap tersimpan dalam data hasil impor.
- Pencarian lokasi: Nominatim. Rute: OSRM/FOSSGIS dengan cadangan Valhalla. Layanan publik ini punya batas pemakaian; untuk produksi gunakan instans sendiri.

## Memulai

Prasyarat: Node.js 20 atau lebih baru.

```bash
npm install --legacy-peer-deps
npm run dev          # http://localhost:3000
```

Aplikasi berjalan penuh tanpa basis data. Tanpa Supabase, laporan komunitas disimpan di `localStorage` perangkat (mode `local_demo`).

### Perintah

| Perintah           | Fungsi              |
| ------------------ | ------------------- |
| `npm run dev`      | Server pengembangan |
| `npm run build`    | Build produksi      |
| `npm test`         | Tes unit (Vitest)   |
| `npm run lint`     | ESLint              |
| `npx tsc --noEmit` | Pemeriksaan tipe    |

### Supabase (opsional)

1. Buat proyek di [Supabase](https://supabase.com) dan jalankan berkas di `supabase/migrations/` berurutan.
2. Salin `.env.example` menjadi `.env.local` dan isi `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY`.

Penyimpanan bersama dipakai bila `NEXT_PUBLIC_SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` terpasang:

- `/api/reports` (rambu) dan `/api/parking-reports` (tempat parkir dan tarif) menulis ke Supabase lewat service role.
- Tanpa service role, `/api/parking-reports` hanya memvalidasi dan laporan disimpan di `localStorage` perangkat (`local_demo`). API tidak pernah menulis dengan kunci anon.
- Jalankan migrasi 001 sampai 005 berurutan. Migrasi 005 mengaktifkan RLS dan membatasi `anon` ke baca saja.
- `SUPABASE_SERVICE_ROLE_KEY` bersifat rahasia: jangan diberi awalan `NEXT_PUBLIC_`.

## Struktur

```
src/app/             halaman dan API (route, reports, parking-reports)
src/components/      peta, panel, dialog laporan, feed
src/lib/             geometri, regulasi, aturan laporan
src/data/            data parkir, zona, batas kota (JSON)
scripts/             pembangun data OSM
supabase/migrations/ skema basis data
```

## Keterbatasan yang diketahui

- Voting tidak punya identitas pengguna: satu suara per perangkat hanya ditegakkan di klien, server hanya membatasi laju per IP. Jalur Supabase diuji dengan klien palsu, belum dengan basis data sungguhan.
- 17 ruas jalan pada dataset zona belum cocok dengan geometri OSM dan 58 kelurahan masih zona hasil inferensi.
- Tarif motor memakai rute mobil.
- Ikon parkir pada kanvas peta belum bisa dijangkau keyboard (daftar parkir di panel bisa).

## Berkontribusi

Lihat [CONTRIBUTING.md](CONTRIBUTING.md). Riwayat perubahan ada di [CHANGELOG.md](CHANGELOG.md).

## Lisensi

[MIT](LICENSE). Data OpenStreetMap tunduk pada lisensi ODbL.
