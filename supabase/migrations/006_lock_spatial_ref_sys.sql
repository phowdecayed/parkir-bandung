-- CATATAN: migrasi ini TIDAK berefek di Supabase hosted.
-- spatial_ref_sys dimiliki supabase_admin (ekstensi PostGIS di schema public) dan hak anon
-- diberikan oleh supabase_admin; REVOKE dari peran postgres tidak dapat mencabutnya.
-- Dipertahankan hanya agar riwayat migrasi lokal dan remote sinkron.
-- Mitigasi nyata butuh proyek dengan PostGIS di schema "extensions" atau bantuan dukungan Supabase.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.spatial_ref_sys FROM anon, authenticated, PUBLIC;
