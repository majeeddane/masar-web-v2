-- Run once before deploying Patch 11. Adds Arabic display/original title columns; no job rows changed.
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS title_original text;
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS title_ar text;
GRANT SELECT (title_original, title_ar) ON public.jobs TO anon, authenticated;
