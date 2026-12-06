-- Pengaman untuk proyek lama yang memasang PostGIS di schema public.
-- Di proyek lama migrasi ini tidak berefek: spatial_ref_sys dimiliki supabase_admin dan hak anon
-- diberikan olehnya, sehingga REVOKE dari peran postgres tidak dapat mencabutnya.
-- Di proyek baru PostGIS ada di schema "extensions", jadi tabelnya tidak ada di public dan
-- blok ini dilewati. Dipertahankan agar riwayat migrasi lokal dan remote sinkron.
DO $$
BEGIN
  IF to_regclass('public.spatial_ref_sys') IS NOT NULL THEN
    REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.spatial_ref_sys FROM anon, authenticated, PUBLIC;
  END IF;
END
$$;
