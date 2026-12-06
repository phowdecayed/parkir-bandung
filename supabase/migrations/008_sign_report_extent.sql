-- Arah dan jarak jangkauan rambu P coret / S coret (Permenhub PM 13/2014 Pasal 42 ayat 3).
-- Keduanya opsional: NULL berarti pelapor tidak mengisi (aplikasi hanya menampilkan titik).
-- extent_m NULL berarti jangkauan baku 30 m; angka lain berasal dari papan tambahan.
ALTER TABLE public.sign_reports
  ADD COLUMN IF NOT EXISTS heading_deg SMALLINT CHECK (heading_deg BETWEEN 0 AND 359),
  ADD COLUMN IF NOT EXISTS extent_m SMALLINT CHECK (extent_m BETWEEN 5 AND 500);
