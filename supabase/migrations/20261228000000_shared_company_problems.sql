CREATE TABLE IF NOT EXISTS public.company_problems (
  id UUID PRIMARY KEY DEFAULT GEN_RANDOM_UUID(),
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
  created_by UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company, leetcode_url)
);

CREATE INDEX IF NOT EXISTS company_problems_company_created_idx
  ON public.company_problems (company, created_at);

ALTER TABLE public.company_problems ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS company_problems_select_all ON public.company_problems;
CREATE POLICY company_problems_select_all ON public.company_problems
  FOR SELECT TO anon, authenticated USING (TRUE);

DROP POLICY IF EXISTS company_problems_insert_admin ON public.company_problems;
CREATE POLICY company_problems_insert_admin ON public.company_problems
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = '795f7f43-4d96-4854-a32e-975b889facda'::UUID
    AND created_by = auth.uid()
  );

GRANT SELECT ON public.company_problems TO anon, authenticated;
GRANT INSERT ON public.company_problems TO authenticated;
