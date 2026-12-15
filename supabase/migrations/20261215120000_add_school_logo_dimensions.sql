ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS logo_width_px integer NOT NULL DEFAULT 240,
  ADD COLUMN IF NOT EXISTS logo_height_px integer NOT NULL DEFAULT 64;

ALTER TABLE public.schools
  DROP CONSTRAINT IF EXISTS schools_logo_width_px_check,
  DROP CONSTRAINT IF EXISTS schools_logo_height_px_check;

ALTER TABLE public.schools
  ADD CONSTRAINT schools_logo_width_px_check CHECK (logo_width_px BETWEEN 40 AND 600),
  ADD CONSTRAINT schools_logo_height_px_check CHECK (logo_height_px BETWEEN 20 AND 240);
