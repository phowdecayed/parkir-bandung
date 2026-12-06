-- Jumlah uang yang ditagih jukir liar (rupiah). Opsional: NULL berarti tidak diisi.
ALTER TABLE public.sign_reports
  ADD COLUMN IF NOT EXISTS amount_charged INTEGER CHECK (amount_charged BETWEEN 0 AND 1000000);
