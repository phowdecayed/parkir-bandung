-- Hapus data contoh yang pernah dimasukkan migrasi 003.
-- Dua laporan rambu contoh (foto 'seed/...') tampil seperti laporan warga yang sudah terkonfirmasi.
-- 13 titik parkir contoh adalah satu-satunya baris parking_spots dengan is_verified = true
-- (titik OSM selalu is_verified = false).
BEGIN;
DELETE FROM public.sign_reports WHERE photo_path LIKE 'seed/%';
DELETE FROM public.parking_spots WHERE is_verified = true;
COMMIT;
