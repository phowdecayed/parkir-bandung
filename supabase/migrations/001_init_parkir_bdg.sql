-- Parkir Bandung MVP Schema (PostgreSQL + PostGIS + Storage)
-- Grounded in Perda Kota Bandung No. 2/2025, Perwal No. 50/2026, and Perda No. 12/2024.

-- PostGIS di schema "extensions", bukan "public": tabel spatial_ref_sys tidak ikut terekspos
-- lewat PostgREST sehingga tidak bisa ditulis anon.
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;
SET search_path = public, extensions;

-- 1. Parking Zones (Pusat Kota, Penyangga, Pinggiran)
CREATE TABLE IF NOT EXISTS public.parking_zones (
  id TEXT PRIMARY KEY, -- 'pusat' | 'penyangga' | 'pinggiran'
  name TEXT NOT NULL,
  description TEXT,
  motor_rate_per_hour INTEGER NOT NULL,
  mobil_rate_per_hour INTEGER NOT NULL,
  legal_basis TEXT NOT NULL DEFAULT 'Perda Kota Bandung No. 2 Tahun 2025',
  geom GEOMETRY(MultiPolygon, 4326) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_parking_zones_geom ON public.parking_zones USING GIST (geom);

-- 2. Official & Curated Parking Spots (Off-Street & On-Street)
CREATE TABLE IF NOT EXISTS public.parking_spots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('off_street_mall', 'off_street_building', 'off_street_lot', 'on_street_tpe', 'on_street_official')),
  zone_id TEXT NOT NULL REFERENCES public.parking_zones(id),
  address TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  geom GEOGRAPHY(Point, 4326) GENERATED ALWAYS AS (ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography) STORED,
  motor_rate_min INTEGER NOT NULL,
  motor_rate_max INTEGER NOT NULL,
  mobil_rate_min INTEGER NOT NULL,
  mobil_rate_max INTEGER NOT NULL,
  has_vip BOOLEAN NOT NULL DEFAULT false,
  has_valet BOOLEAN NOT NULL DEFAULT false,
  is_verified BOOLEAN NOT NULL DEFAULT true,
  legal_basis TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_parking_spots_geom ON public.parking_spots USING GIST (geom);

-- 3. Restricted Zones / No-Parking & No-Stop Corridors
CREATE TABLE IF NOT EXISTS public.restricted_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  restriction_type TEXT NOT NULL CHECK (restriction_type IN ('no_stop', 'no_parking', 'tow_zone')),
  street_name TEXT NOT NULL,
  description TEXT,
  legal_basis TEXT NOT NULL DEFAULT 'Perda Kota Bandung No. 12 Tahun 2024 & UU No. 22 Tahun 2009',
  geom GEOMETRY(LineString, 4326) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_restricted_zones_geom ON public.restricted_zones USING GIST (geom);

-- 4. Community Geo-Tagged Traffic Sign Reports
CREATE TABLE IF NOT EXISTS public.sign_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sign_type TEXT NOT NULL CHECK (sign_type IN ('p_coret', 's_coret', 'rawan_derek', 'jukir_liar')),
  vehicle_scope TEXT NOT NULL DEFAULT 'semua' CHECK (vehicle_scope IN ('semua', 'motor', 'mobil')),
  lat DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN -7.05 AND -6.80),
  lng DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN 107.50 AND 107.76),
  geom GEOGRAPHY(Point, 4326) GENERATED ALWAYS AS (ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography) STORED,
  street_name TEXT,
  notes TEXT,
  photo_path TEXT NOT NULL,
  photo_url TEXT NOT NULL,
  photo_mime TEXT NOT NULL CHECK (photo_mime IN ('image/jpeg', 'image/png', 'image/webp')),
  photo_size_bytes INTEGER NOT NULL CHECK (photo_size_bytes > 0 AND photo_size_bytes <= 2097152),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'removed')),
  confirmations_count INTEGER NOT NULL DEFAULT 1,
  removals_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sign_reports_geom ON public.sign_reports USING GIST (geom);

-- 5. Spatial RPC: Find nearest legal parking spots
CREATE OR REPLACE FUNCTION public.find_nearest_parking(
  target_lat DOUBLE PRECISION,
  target_lng DOUBLE PRECISION,
  radius_meters INTEGER DEFAULT 1500,
  limit_count INTEGER DEFAULT 10
)
RETURNS TABLE (
  id UUID,
  name TEXT,
  category TEXT,
  zone_id TEXT,
  address TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  motor_rate_min INTEGER,
  motor_rate_max INTEGER,
  mobil_rate_min INTEGER,
  mobil_rate_max INTEGER,
  has_vip BOOLEAN,
  has_valet BOOLEAN,
  is_verified BOOLEAN,
  legal_basis TEXT,
  notes TEXT,
  distance_meters DOUBLE PRECISION
)
LANGUAGE sql STABLE SET search_path = public, extensions AS $$
  SELECT
    p.id, p.name, p.category, p.zone_id, p.address,
    p.lat, p.lng, p.motor_rate_min, p.motor_rate_max,
    p.mobil_rate_min, p.mobil_rate_max, p.has_vip, p.has_valet,
    p.is_verified, p.legal_basis, p.notes,
    ST_Distance(p.geom, ST_SetSRID(ST_MakePoint(target_lng, target_lat), 4326)::geography) AS distance_meters
  FROM public.parking_spots p
  WHERE ST_DWithin(p.geom, ST_SetSRID(ST_MakePoint(target_lng, target_lat), 4326)::geography, radius_meters)
  ORDER BY distance_meters ASC
  LIMIT limit_count;
$$;

-- 6. Spatial RPC: Get Parking Zone at a point
CREATE OR REPLACE FUNCTION public.get_zone_at_point(
  target_lat DOUBLE PRECISION,
  target_lng DOUBLE PRECISION
)
RETURNS TABLE (
  id TEXT,
  name TEXT,
  motor_rate_per_hour INTEGER,
  mobil_rate_per_hour INTEGER,
  legal_basis TEXT
)
LANGUAGE sql STABLE SET search_path = public, extensions AS $$
  SELECT z.id, z.name, z.motor_rate_per_hour, z.mobil_rate_per_hour, z.legal_basis
  FROM public.parking_zones z
  WHERE ST_Contains(z.geom, ST_SetSRID(ST_MakePoint(target_lng, target_lat), 4326))
  LIMIT 1;
$$;

-- 7. Row Level Security (Public Read, Controlled Insert)
ALTER TABLE public.parking_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parking_spots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restricted_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sign_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read parking_zones" ON public.parking_zones FOR SELECT USING (true);
CREATE POLICY "Public read parking_spots" ON public.parking_spots FOR SELECT USING (true);
CREATE POLICY "Public read restricted_zones" ON public.restricted_zones FOR SELECT USING (true);
CREATE POLICY "Public read sign_reports" ON public.sign_reports FOR SELECT USING (status <> 'removed');

-- 8. Storage Bucket for Geo-Tagged Sign Photos (2 MB limit & strict MIME allowlist)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'traffic-sign-reports',
  'traffic-sign-reports',
  true,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "Public read sign photos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'traffic-sign-reports');
