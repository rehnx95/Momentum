DO $$
BEGIN
  IF (
    SELECT COUNT(*)
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'daily_logs'
      AND column_name IN ('dsa_hours', 'backend_hours')
  ) = 2 THEN
    EXECUTE 'ALTER TABLE public.daily_logs DROP CONSTRAINT IF EXISTS daily_logs_study_total_check';
    EXECUTE 'ALTER TABLE public.daily_logs ADD CONSTRAINT daily_logs_study_total_check CHECK (COALESCE(dsa_hours, 0) + COALESCE(backend_hours, 0) <= 24) NOT VALID';
  END IF;
END
$$;

ALTER TABLE public.profiles
DROP COLUMN IF EXISTS daily_log_visible;
