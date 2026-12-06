-- Kunci akses publik: anon dan authenticated hanya boleh membaca.
-- Penulisan hanya lewat service role (API server), yang melewati RLS.

ALTER TABLE public.parking_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parking_spots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restricted_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sign_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parking_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read" ON public.parking_zones;
CREATE POLICY "public_read" ON public.parking_zones FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read" ON public.parking_spots;
CREATE POLICY "public_read" ON public.parking_spots FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read" ON public.restricted_zones;
CREATE POLICY "public_read" ON public.restricted_zones FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read" ON public.sign_reports;
CREATE POLICY "public_read" ON public.sign_reports FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read" ON public.parking_reports;
CREATE POLICY "public_read" ON public.parking_reports FOR SELECT TO anon, authenticated USING (true);

-- Cabut hak tulis yang mungkin diberikan default privileges Supabase.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON
  public.parking_zones,
  public.parking_spots,
  public.restricted_zones,
  public.sign_reports,
  public.parking_reports
FROM anon, authenticated;
