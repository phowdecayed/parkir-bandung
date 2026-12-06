# Changelog

Format mengikuti [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/) dan versi mengikuti [SemVer](https://semver.org/lang/id/).

## [Belum dirilis]

## [0.2.0] - 2026-12-06

Rilis publik pertama.

### Ditambahkan
- MVP dasar: peta MapLibre, tiga zona parkir, rekomendasi parkir terdekat, laporan rambu dengan foto geo-tag dan validasi berkas.
- Pelaporan komunitas untuk tempat parkir baru dan tarif tidak sesuai, dengan cek zona otomatis dan vonis tarif terhadap acuan Perda 2/2025 dan Perwal 50/2026.
- Feed komunitas dengan voting "Akurat" atau "Hoaks"; tempat baru muncul sebagai titik parkir berlabel laporan warga.
- Endpoint `POST /api/parking-reports` dan migrasi `002_parking_reports.sql` (belum terhubung ke penyimpanan bersama).
- 477 titik parkir (data OpenStreetMap), pembeda parkir motor dan mobil, ikon parkir terbaca di peta.
- Zonasi seluruh kota berbasis batas administratif, ruas jalan resmi, dan kelurahan.
- Pencarian asal dan tujuan, alur asal → berkendara → parkir → jalan kaki → tujuan.
- Rute jalan kaki nyata dengan cadangan Valhalla.
- Skala peta grafis di kiri bawah; legenda vertikal.

### Diubah
- Posisi awal peta netral (tanpa tujuan atau pin bawaan), tampil seluruh kota.
- Label antarmuka memakai huruf biasa, bukan kapital berjarak; judul bagian lebih tegas dengan pemisah.
- Batas kolom isian dan tombol outline dipertegas (kontras komponen minimal 3:1); tombol "Cari" menjadi outline agar hanya pilihan aktif yang berwarna penuh; tombol laporan dipindah di bawah perencana perjalanan.
- Kartu daftar dan feed tanpa ruang kosong berlebih di atas.
- Warna `destructive` digelapkan agar teks tombol "Lapor Rambu" memenuhi kontras 4,5:1.

### Diperbaiki
- Teks skala peta melewati kartu; legenda tumpang tindih dengan atribusi.
- Garis koridor larangan melenceng dari basemap; rambu S coret salah bentuk.
- Zona menembus batas kota (mis. Cimahi).
- Pencarian gagal menemukan nama dari rekomendasi.
- Galat konsol akibat tile zoom 20.
