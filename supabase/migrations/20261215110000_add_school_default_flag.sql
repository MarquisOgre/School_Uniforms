ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false;

-- Preserve the current live school as the initial default when no default exists.
UPDATE public.schools
SET is_default = true
WHERE code = 'NARAYANA'
  AND NOT EXISTS (SELECT 1 FROM public.schools WHERE is_default = true);

-- Enforce at most one default school.
CREATE UNIQUE INDEX IF NOT EXISTS schools_single_default_idx
  ON public.schools (is_default)
  WHERE is_default = true;
