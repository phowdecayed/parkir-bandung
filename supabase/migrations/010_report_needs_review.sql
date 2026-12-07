ALTER TABLE public.parking_reports
  DROP CONSTRAINT parking_reports_status_check,
  ADD CONSTRAINT parking_reports_status_check
    CHECK (status IN ('pending', 'verified', 'needs_review', 'removed'));

ALTER TABLE public.sign_reports
  DROP CONSTRAINT sign_reports_status_check,
  ADD CONSTRAINT sign_reports_status_check
    CHECK (status IN ('pending', 'verified', 'needs_review', 'removed'));
