CREATE TABLE IF NOT EXISTS public.problem_metadata (
  user_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  problem_id TEXT NOT NULL,
  is_starred BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, problem_id),
  CONSTRAINT problem_metadata_notes_length_check CHECK (char_length(notes) <= 10000)
);

ALTER TABLE public.problem_metadata
ADD COLUMN IF NOT EXISTS is_starred BOOLEAN NOT NULL DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS notes TEXT NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.problem_metadata ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS problem_metadata_access_own ON public.problem_metadata;

CREATE POLICY problem_metadata_access_own ON public.problem_metadata
FOR ALL TO authenticated
USING (auth.uid () = user_id)
WITH CHECK (auth.uid () = user_id);
