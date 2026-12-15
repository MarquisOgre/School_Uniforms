-- Add school-specific favicon support for the public site and portal.
ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS favicon_url text;
