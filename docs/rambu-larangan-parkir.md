# Rambu larangan parkir dan berhenti: temuan dan rencana

Catatan ini menjelaskan apa yang sudah ada di aplikasi, apa yang kami temukan saat menelusuri sumber data, dan arah pengembangan berikutnya.

## Yang sudah ada (opsi 1: laporan warga)

Warga melapor rambu P coret (dilarang parkir) atau S coret (dilarang berhenti) lewat tombol "Lapor". Selain titik, pelapor bisa mengisi:

- **Arah kendaraan yang dilarang** (8 arah mata angin, disimpan sebagai `heading_deg` 0–359).
- **Jarak papan tambahan** dalam meter (`extent_m`, 5–500). Kosong berarti jangkauan baku 30 m.

Bila arah diisi, peta menggambar garis merah dari titik rambu sejauh jangkauan itu, dan popup menulis "Larangan berlaku N m searah lalu lintas". Tanpa arah, aplikasi hanya menampilkan titik.

Kode: `src/lib/sign-extent.ts` (rumus titik tujuan dan validasi), `src/components/ParkingMap.tsx` (lapisan `sign-extents`), migrasi `supabase/migrations/008_sign_report_extent.sql`.

## Dasar aturan

Permenhub PM 13 Tahun 2014 tentang Rambu Lalu Lintas, Pasal 42: larangan parkir dan berhenti berlaku sejauh 30 m dari rambu searah lalu lintas, atau sesuai papan tambahan, dan rambu diulang bila bagian terlarang lebih panjang. Rambu dipasang di awal ruas yang dilarang. Angka 30 m dipakai sebagai nilai baku di aplikasi.

## Temuan penelusuran sumber data

- **OpenStreetMap:** data tiang rambu larangan parkir/berhenti di Kota Bandung praktis tidak ada (tidak ditemukan titik `traffic_sign` dengan jenis P/S coret). Yang ada hanya garis jalan dan sebagian tag `parking:lane` atau `parking:condition`, itu pun jarang.
- **OpenData Bandung:** dataset lokasi rambu belum ditemukan (pencarian katalog belum menyeluruh; perlu dicek ulang).
- Karena itu aplikasi tidak bisa menghitung otomatis; data harus datang dari warga atau dari instansi.

## Kemungkinan pengembangan

1. **Mapillary:** gambar jalan dari kontributor dipindai untuk rambu (deteksi `regulatory--no-parking` dan `regulatory--no-stopping`). Perlu token API dan pengecekan dulu seberapa luas cakupan fotonya di Bandung. Hasil deteksi harus ditandai "belum diverifikasi".
2. **Data Dishub:** ajukan permintaan data lewat PPID Dishub Kota Bandung (lokasi rambu, ruas jalan terlarang, titik penertiban). Bila diberikan, impor sebagai sumber resmi terpisah dari laporan warga.
3. **Pemetaan di OSM:** ajak kontributor menandai rambu dengan `traffic_sign=*` atau `traffic_sign:forward` agar semua orang ikut memakai. Panduan singkat bisa ditambahkan di footer kontribusi.
4. **Garis mengikuti jalan:** sekarang garis lurus. Bisa dipotong mengikuti geometri jalan OSM (snap ke jalan terdekat), sehingga tidak memotong bangunan di tikungan.
5. **Peringatan di sekitar tujuan:** pakai garis jangkauan untuk memberi tahu "tujuan Anda berada dalam jangkauan rambu larangan" dan menandai tempat parkir terdekat yang berada di dalamnya.
6. **Verifikasi laporan rambu:** popup rambu belum punya tombol Akurat/Hoaks seperti laporan tempat parkir. Tambahkan, lalu sembunyikan laporan yang dibantah.
7. **Pembaruan berkala:** rambu bisa dicabut atau dipindah, jadi tampilkan usia laporan dan sembunyikan yang lama tanpa konfirmasi.
8. **Arah dari kompas atau peta:** ganti pilihan 8 arah dengan menggambar arah langsung di peta atau memakai kompas perangkat.
