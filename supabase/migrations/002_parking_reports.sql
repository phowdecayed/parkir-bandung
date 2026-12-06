-- Laporan komunitas: tempat parkir baru dan tarif tidak sesuai.
create table if not exists public.parking_reports (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('new_place','tariff_mismatch')),
  name text not null check (char_length(name) between 3 and 80),
  place_kind text not null check (place_kind in ('gedung','pelataran','tepi_jalan','informal')),
  lat double precision not null,
  lng double precision not null,
  zone_id text,
  fee text not null check (fee in ('paid','free','unknown')),
  motor_rate integer check (motor_rate between 0 and 200000),
  mobil_rate integer check (mobil_rate between 0 and 200000),
  spot_id text,
  verdict text not null,
  notes text not null default '' check (char_length(notes) <= 300),
  confirmations_count integer not null default 1,
  removals_count integer not null default 0,
  status text not null default 'pending' check (status in ('pending','verified','removed')),
  created_at timestamptz not null default now()
);
alter table public.parking_reports enable row level security;
create policy "parking_reports_read" on public.parking_reports for select using (true);
-- Penulisan hanya lewat service role (API server); tidak ada policy insert/update publik.
