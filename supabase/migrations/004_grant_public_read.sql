-- Grant PostgREST schema & table privileges for anon, authenticated, and service_role
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT ON
  public.parking_zones,
  public.parking_spots,
  public.restricted_zones,
  public.sign_reports,
  public.parking_reports
TO anon, authenticated;

GRANT ALL ON
  public.parking_zones,
  public.parking_spots,
  public.restricted_zones,
  public.sign_reports,
  public.parking_reports
TO service_role;
