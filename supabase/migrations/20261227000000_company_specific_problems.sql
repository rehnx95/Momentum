CREATE TABLE IF NOT EXISTS public.user_company_problems (
  id UUID PRIMARY KEY DEFAULT GEN_RANDOM_UUID(),
  user_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (CHAR_LENGTH(title) BETWEEN 1 AND 200),
  leetcode_url TEXT NOT NULL CHECK (CHAR_LENGTH(leetcode_url) BETWEEN 1 AND 2048),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
  company TEXT NOT NULL CHECK (CHAR_LENGTH(company) BETWEEN 1 AND 100),
  duration TEXT NOT NULL CHECK (
    duration IN (
      'all',
      'thirty-days',
      'three-months',
      'six-months',
      'more-than-six-months'
    )
  ),
  progress_id TEXT NOT NULL CHECK (CHAR_LENGTH(progress_id) BETWEEN 1 AND 255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.user_settings
ADD COLUMN IF NOT EXISTS show_company_problems BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS user_company_problems_user_created_idx ON public.user_company_problems (user_id, created_at);

ALTER TABLE public.user_company_problems ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_company_problems_select_own ON public.user_company_problems;

CREATE POLICY user_company_problems_select_own ON public.user_company_problems FOR
SELECT
  TO authenticated USING (auth.uid () = user_id);

DROP POLICY IF EXISTS user_company_problems_insert_own ON public.user_company_problems;

CREATE POLICY user_company_problems_insert_own ON public.user_company_problems FOR INSERT TO authenticated
WITH
  CHECK (auth.uid () = user_id);

GRANT
SELECT
,
  INSERT ON public.user_company_problems TO authenticated;
