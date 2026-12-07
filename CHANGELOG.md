# Changelog

Format mengikuti [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/) dan versi mengikuti [SemVer](https://semver.org/lang/id/).

## [Belum dirilis]

### Diubah

- Parkir terdekat memberi catatan "Jalan memutar" bila jalur pejalan kaki lebih dari 2x garis lurus dan selisihnya lebih dari 200 m (mis. kompleks berpagar seperti Gedung Sate: garis lurus sekitar 100 m, rute OSM 1,0 km). Itu memang jalur OSM, bukan salah hitung, jadi urutan tetap mengikuti jarak jalan kaki.
- Pencarian: akhiran "Bandung" tidak lagi ditempel ke kueri Photon (bbox sudah membatasi, dan akhiran itu membuat "Bandara Husein Sastranegara" hanya menemukan restoran). Delapan tujuan populer ditambahkan (bandara, Stasiun Bandung dan Kiaracondong, Terminal Leuwipanjang dan Cicaheum, RSHS, BIP, ITB). Permintaan Photon dan Nominatim dibatasi 6 detik agar tidak menggantung.
- Tagline header tidak lagi menulis "Parkir resmi" (data masih belum terverifikasi): menjadi "Peta parkir, tarif zona & hindari derek".
- Data parkir OSM disaring: lahan milik usaha kecil (SPBU, minimarket, restoran cepat saji, bank, ruko) dan lahan tanpa nama di sebelahnya disembunyikan, sedangkan mal, stasiun, terminal, rumah sakit, pasar, hotel, kampus, dan gedung parkir tetap tampil walau OSM menandainya khusus pelanggan. Titik turun dari 466 menjadi 339. Titik tanpa nama diberi label "dekat …" dari pencarian terbalik OSM (`scripts/enrich-osm-parking.py`).
- Jenis tempat parkir mengikuti Perwal 121/2022 Pasal 1: tepi jalan (TPE), gedung parkir, pelataran parkir. Tampil sebagai badge di kartu dan popup peta, plus filter di panel. Gedung dan pelataran di lingkungan simpul transportasi, pendidikan, atau kesehatan diberi badge tambahan (dikenali dari nama tempat).
- Panel memuat ringkasan hak pengguna di gedung dan pelataran: masa tenggang 3 menit, karcis wajib, tarif sudah termasuk pajak dan keamanan, ganti rugi lewat asuransi, denda karcis hilang (Perwal 121/2022 Pasal 5, 6, 8, 16).
- Pencarian asal dan tujuan kini langsung: saran muncul saat mengetik (jeda 300 ms, mulai 2 huruf) lewat Photon, bisa dipilih dengan panah dan Enter, dan Enter tanpa memilih akan mengambil hasil teratas. Tombol "Cari" dihapus. Nominatim hanya dipakai sebagai cadangan saat Enter ditekan, sesuai kebijakan layanannya.
- Tombol X di kolom pencarian dan tombol "Reset asal dan tujuan" untuk mengosongkan perjalanan.
- Koridor larangan: tidak ada sumber resmi Kota Bandung untuk keempatnya. Koridor Dago/Juanda dihapus; Asia Afrika, Braga, dan Pasupati tetap digambar tetapi teksnya diganti menjadi "sering ditertibkan / belum diverifikasi" dan tidak lagi mengklaim rambu atau dasar hukum tertentu.
- Dua laporan rambu contoh dan 13 titik parkir contoh dihapus dari kode dan dari database (migrasi 007).
- Formulir lapor dibuat lebih ringkas: dua kolom, koordinat dan tombol GPS satu baris, tombol kirim tetap terlihat.
- Footer ajakan berkontribusi di dasar panel (desktop) dan di akhir lembar bawah (mobile), dengan tautan ke repositori GitHub.
- 13 titik parkir contoh (seed manual, bukan data OpenData Bandung) dihapus. Sumber yang tampil kini dua: "Laporan Wargi" dan "OpenStreetMap", di kartu panel dan popup peta.
- Dua tombol lapor diganti satu tombol "Lapor" di peta (kanan atas di desktop, bilah atas di mobile) yang membuka dialog pemilih berisi penjelasan tiap jenis laporan.
- Skala peta: satu label jarak di ujung batang, tidak lagi bertumpuk pada zoom dekat.
- Legenda bisa disembunyikan dan dibuka lagi; terbuka bawaan di desktop, tertutup di mobile.
- Legenda dan lapisan zona tertutup/mati secara bawaan.
- Placeholder kolom pencarian dipersingkat agar tidak terpotong di layar sempit.

### Ditambahkan

- Halaman `/tentang`: asal data, batasan, tanggal data diperbarui, ringkasan privasi (termasuk catatan bahwa foto rambu publik dan metadata EXIF tidak dihapus), dan kontak lewat isu GitHub. Ditautkan dari footer panel.
- Laporan jukir liar punya kolom opsional "Jumlah yang ditagih (Rp)", tampil di popup. Migrasi `009_sign_report_amount.sql`.
- Laporan rambu P coret dan S coret bisa memuat arah kendaraan dan jarak papan tambahan. Peta menggambar garis jangkauan (baku 30 m menurut PM 13/2014 Pasal 42, atau sesuai papan tambahan). Migrasi `008_sign_report_extent.sql`. Catatan pengembangan lanjutan ada di `docs/rambu-larangan-parkir.md`.
- Metadata OpenGraph dan Twitter dengan gambar pratinjau tautan baru.
- `/api/parking-reports` menyimpan ke Supabase (GET, POST, PATCH) bila service role terpasang, dengan pembatas laju per IP; tanpa itu tetap berjalan di mode lokal.

### Keamanan

- Perbaikan XSS tersimpan: popup laporan rambu dirakit dengan node DOM dan `textContent`, bukan `setHTML` dengan teks warga.
- Teks laporan dibersihkan di server (karakter kontrol dan pemisah Unicode dibuang); pembatas laju per IP juga berlaku di `/api/reports`.
- Migrasi `005_rls_public_read_only.sql`: RLS aktif di semua tabel, anon dan authenticated hanya bisa membaca.
- `supabase/.temp/` tidak lagi dilacak git.
- Celah tabel PostGIS `spatial_ref_sys` yang bisa ditulis `anon` ditutup dengan memindahkan produksi ke proyek Supabase baru: PostGIS dipasang di schema `extensions` (migrasi 001), fungsi memakai `search_path = public, extensions`, dan seed 003 menyetel `search_path` yang sama. Proyek lama sudah dijeda dan tidak dipakai lagi.

### Aksesibilitas

- Peta punya region berlabel dan ringkasan teks untuk pembaca layar; tautan "Lewati ke panel perjalanan" untuk pengguna keyboard.
- Area klik saklar zona diperbesar menjadi 45x30 px (WCAG 2.2 target minimal 24 px).
- Dialog laporan mengembalikan fokus ke tombol "Lapor" saat ditutup.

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
