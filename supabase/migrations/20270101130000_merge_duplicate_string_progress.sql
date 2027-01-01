CREATE OR REPLACE FUNCTION public.sync_builtin_sheet_data (requested_sheets JSONB) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER
SET
  search_path = public,
  pg_temp AS $$
DECLARE
  requested_sheet JSONB;
  template_id TEXT;
  template_title TEXT;
  template_data JSONB;
  sheet_uuid UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to synchronize built-in sheets.';
  END IF;
  IF jsonb_typeof(requested_sheets) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'A list of built-in sheet templates is required.';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::TEXT), 0);

  FOR requested_sheet IN
    SELECT value FROM jsonb_array_elements(requested_sheets)
  LOOP
    template_id := requested_sheet->>'id';
    template_title := requested_sheet->>'title';
    template_data := requested_sheet->'sheet_data';

    IF template_id IS NULL
      OR template_id !~ '^[a-z0-9_-]{1,80}$'
      OR template_title IS NULL
      OR char_length(template_title) NOT BETWEEN 1 AND 80
      OR jsonb_typeof(template_data) IS DISTINCT FROM 'object'
      OR jsonb_typeof(template_data->'steps') IS DISTINCT FROM 'array'
      OR pg_column_size(template_data) > 2097152
    THEN
      RAISE EXCEPTION 'A built-in sheet template is invalid.';
    END IF;

    SELECT sheets.id
    INTO sheet_uuid
    FROM public.user_sheets AS sheets
    WHERE sheets.user_id = auth.uid()
      AND sheets.builtin_template_id = template_id;

    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.user_deleted_builtin_sheets AS deleted
      WHERE deleted.user_id = auth.uid()
        AND deleted.sheet_id = template_id
    ) THEN
      CONTINUE;
    END IF;

    IF template_id = 'dsa' THEN
      INSERT INTO public.progress AS target_progress (
        user_id,
        problem_id,
        state,
        completed_on,
        updated_at
      )
      SELECT
        source_progress.user_id,
        mapping.new_problem_id,
        CASE
          WHEN source_progress.state = 'done'
            OR existing_progress.state = 'done'
            THEN 'done'
          WHEN source_progress.state = 'skipped'
            OR existing_progress.state = 'skipped'
            THEN 'skipped'
          ELSE 'todo'
        END,
        CASE
          WHEN source_progress.state = 'done'
            OR existing_progress.state = 'done'
            THEN COALESCE(source_progress.completed_on, existing_progress.completed_on)
          ELSE NULL
        END,
        GREATEST(
          source_progress.updated_at,
          COALESCE(existing_progress.updated_at, source_progress.updated_at)
        )
      FROM public.progress AS source_progress
      CROSS JOIN LATERAL (
        VALUES
          (
            'custom-' || sheet_uuid::TEXT || '::s5-5.1-p136',
            'custom-' || sheet_uuid::TEXT || '::s18-18.1-p505'
          ),
          (
            'custom-' || sheet_uuid::TEXT || '::s5-5.2-p145',
            'custom-' || sheet_uuid::TEXT || '::s18-18.1-p514'
          )
      ) AS mapping(old_problem_id, new_problem_id)
      LEFT JOIN public.progress AS existing_progress
        ON existing_progress.user_id = source_progress.user_id
       AND existing_progress.problem_id = mapping.new_problem_id
      WHERE source_progress.user_id = auth.uid()
        AND source_progress.problem_id = mapping.old_problem_id
      ON CONFLICT (user_id, problem_id) DO UPDATE
      SET
        state = CASE
          WHEN target_progress.state = 'done'
            OR EXCLUDED.state = 'done'
            THEN 'done'
          WHEN target_progress.state = 'skipped'
            OR EXCLUDED.state = 'skipped'
            THEN 'skipped'
          ELSE 'todo'
        END,
        completed_on = CASE
          WHEN target_progress.state = 'done'
            OR EXCLUDED.state = 'done'
            THEN COALESCE(target_progress.completed_on, EXCLUDED.completed_on)
          ELSE NULL
        END,
        updated_at = GREATEST(target_progress.updated_at, EXCLUDED.updated_at);

      DELETE FROM public.progress AS removed_progress
      USING (
        VALUES
          ('custom-' || sheet_uuid::TEXT || '::s5-5.1-p136'),
          ('custom-' || sheet_uuid::TEXT || '::s5-5.2-p145')
      ) AS removed(mapping_problem_id)
      WHERE removed_progress.user_id = auth.uid()
        AND removed_progress.problem_id = removed.mapping_problem_id;
    END IF;

    UPDATE public.user_sheets AS sheets
    SET title = template_title,
        sheet_data = template_data
    WHERE sheets.id = sheet_uuid
      AND sheets.user_id = auth.uid()
      AND sheets.builtin_template_id = template_id
      AND (
        sheets.title IS DISTINCT FROM template_title
        OR sheets.sheet_data IS DISTINCT FROM template_data
      );
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_builtin_sheet_data (JSONB)
FROM
  PUBLIC,
  anon;

GRANT EXECUTE ON FUNCTION public.sync_builtin_sheet_data (JSONB) TO authenticated;
