CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT GEN_RANDOM_UUID(),
  user_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  last_sent_local_date DATE,
  claimed_local_date DATE,
  claim_expires_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS push_subscriptions_daily_due_idx ON public.push_subscriptions (timezone, last_sent_local_date)
WHERE
  enabled = TRUE;

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

GRANT
SELECT
,
  INSERT,
UPDATE,
DELETE ON public.push_subscriptions TO authenticated,
service_role;

REVOKE ALL ON public.push_subscriptions
FROM
  PUBLIC,
  anon;

DROP POLICY IF EXISTS push_subscriptions_select_own ON public.push_subscriptions;

CREATE POLICY push_subscriptions_select_own ON public.push_subscriptions FOR
SELECT
  TO authenticated USING (auth.uid () = user_id);

DROP POLICY IF EXISTS push_subscriptions_insert_own ON public.push_subscriptions;

CREATE POLICY push_subscriptions_insert_own ON public.push_subscriptions FOR INSERT TO authenticated
WITH
  CHECK (auth.uid () = user_id);

DROP POLICY IF EXISTS push_subscriptions_update_own ON public.push_subscriptions;

CREATE POLICY push_subscriptions_update_own ON public.push_subscriptions
FOR UPDATE
  TO authenticated USING (auth.uid () = user_id)
WITH
  CHECK (auth.uid () = user_id);

DROP POLICY IF EXISTS push_subscriptions_delete_own ON public.push_subscriptions;

CREATE POLICY push_subscriptions_delete_own ON public.push_subscriptions FOR DELETE TO authenticated USING (auth.uid () = user_id);

CREATE OR REPLACE FUNCTION public.register_push_subscription (
  p_endpoint TEXT,
  p_p256dh TEXT,
  p_auth TEXT,
  p_timezone TEXT
) RETURNS VOID LANGUAGE PLPGSQL SECURITY DEFINER
SET
  search_path = public,
  pg_temp AS $$
DECLARE
  current_user_id UUID := auth.uid();
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to register a push subscription.';
  END IF;
  IF p_endpoint IS NULL OR p_endpoint !~ '^https://'
    OR p_p256dh IS NULL OR p_p256dh = ''
    OR p_auth IS NULL OR p_auth = ''
    OR p_timezone IS NULL OR p_timezone = ''
  THEN
    RAISE EXCEPTION 'The push subscription is invalid.';
  END IF;

  BEGIN
    PERFORM NOW() AT TIME ZONE p_timezone;
  EXCEPTION WHEN invalid_parameter_value THEN
    RAISE EXCEPTION 'The device timezone is invalid.';
  END;

  INSERT INTO public.push_subscriptions (
    user_id, endpoint, p256dh, auth, enabled, timezone,
    last_sent_local_date, claimed_local_date, claim_expires_at
  )
  VALUES (current_user_id, p_endpoint, p_p256dh, p_auth, TRUE, p_timezone, NULL, NULL, NULL)
  ON CONFLICT (endpoint) DO UPDATE
  SET user_id = EXCLUDED.user_id,
      p256dh = EXCLUDED.p256dh,
      auth = EXCLUDED.auth,
      enabled = TRUE,
      timezone = EXCLUDED.timezone,
      last_sent_local_date = NULL,
      claimed_local_date = NULL,
      claim_expires_at = NULL,
      created_at = NOW();
END;
$$;

REVOKE ALL ON FUNCTION public.register_push_subscription (TEXT, TEXT, TEXT, TEXT)
FROM
  PUBLIC,
  anon;

GRANT
EXECUTE ON FUNCTION public.register_push_subscription (TEXT, TEXT, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.claim_due_push_subscriptions (p_limit INTEGER DEFAULT 500) RETURNS TABLE (
  subscription_id UUID,
  user_id UUID,
  endpoint TEXT,
  p256dh TEXT,
  auth TEXT,
  local_date DATE
) LANGUAGE PLPGSQL SECURITY DEFINER
SET
  search_path = public,
  pg_temp AS $$
BEGIN
  RETURN QUERY
  WITH due AS (
    SELECT subscription.id, (NOW() AT TIME ZONE subscription.timezone)::DATE AS due_local_date
    FROM public.push_subscriptions AS subscription
    WHERE subscription.enabled = TRUE
      AND (NOW() AT TIME ZONE subscription.timezone)::TIME >= TIME '23:00'
      AND (NOW() AT TIME ZONE subscription.timezone)::TIME < TIME '23:10'
      AND subscription.last_sent_local_date IS DISTINCT FROM
        (NOW() AT TIME ZONE subscription.timezone)::DATE
      AND (
        subscription.claimed_local_date IS DISTINCT FROM
          (NOW() AT TIME ZONE subscription.timezone)::DATE
        OR subscription.claim_expires_at <= NOW()
      )
    ORDER BY subscription.created_at
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 500), 1), 1000)
    FOR UPDATE OF subscription SKIP LOCKED
  )
  UPDATE public.push_subscriptions AS subscription
  SET claimed_local_date = due.due_local_date,
      claim_expires_at = NOW() + INTERVAL '2 minutes'
  FROM due
  WHERE subscription.id = due.id
  RETURNING subscription.id, subscription.user_id, subscription.endpoint,
    subscription.p256dh, subscription.auth, subscription.claimed_local_date;
END;
$$;

CREATE OR REPLACE FUNCTION public.finish_daily_push_subscription (
  p_subscription_id UUID,
  p_local_date DATE,
  p_sent BOOLEAN
) RETURNS VOID LANGUAGE SQL SECURITY DEFINER
SET
  search_path = public,
  pg_temp AS $$
  UPDATE public.push_subscriptions
  SET last_sent_local_date = CASE WHEN p_sent THEN p_local_date ELSE last_sent_local_date END,
      claimed_local_date = NULL,
      claim_expires_at = NULL
  WHERE id = p_subscription_id
    AND claimed_local_date = p_local_date;
$$;

REVOKE ALL ON FUNCTION public.claim_due_push_subscriptions (INTEGER)
FROM
  PUBLIC,
  anon,
  authenticated;

REVOKE ALL ON FUNCTION public.finish_daily_push_subscription (UUID, DATE, BOOLEAN)
FROM
  PUBLIC,
  anon,
  authenticated;

GRANT
EXECUTE ON FUNCTION public.claim_due_push_subscriptions (INTEGER) TO service_role;

GRANT
EXECUTE ON FUNCTION public.finish_daily_push_subscription (UUID, DATE, BOOLEAN) TO service_role;
