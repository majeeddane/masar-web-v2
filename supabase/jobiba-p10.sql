-- Run once before deploying Patch 10. Adds metadata and an atomic feed throttle; no job rows changed.
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS source_posted_at timestamptz;
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS source_expires_at timestamptz;
GRANT SELECT (source_posted_at, source_expires_at) ON public.jobs TO anon, authenticated;

CREATE TABLE IF NOT EXISTS public.jobiba_feed_state (
  feed text PRIMARY KEY,
  last_started_at timestamptz NOT NULL
);
ALTER TABLE public.jobiba_feed_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.jobiba_feed_state FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.jobiba_feed_state TO service_role;

CREATE OR REPLACE FUNCTION public.claim_jobiba_feed()
RETURNS boolean LANGUAGE sql SET search_path = '' AS $$
  WITH claimed AS (
    INSERT INTO public.jobiba_feed_state AS state (feed, last_started_at)
    VALUES ('sa', now())
    ON CONFLICT (feed) DO UPDATE SET last_started_at = excluded.last_started_at
    WHERE state.last_started_at <= now() - interval '1 hour'
    RETURNING 1
  )
  SELECT EXISTS (SELECT 1 FROM claimed);
$$;
REVOKE ALL ON FUNCTION public.claim_jobiba_feed() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_jobiba_feed() TO service_role;
