-- Restore lightweight multi-school support while preserving the existing branch-based application.
-- Existing branches are assigned to one default school; new schools can be added without changing customer flows.

BEGIN;

CREATE TABLE IF NOT EXISTS public.schools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  logo_url text,
  status public.record_status NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.schools (name, code, logo_url)
VALUES ('Narayana Schools', 'NARAYANA', '/Narayana-Logo.png')
ON CONFLICT (code) DO NOTHING;

ALTER TABLE public.branches
  ADD COLUMN IF NOT EXISTS school_id uuid;

UPDATE public.branches
SET school_id = (SELECT id FROM public.schools WHERE code = 'NARAYANA')
WHERE school_id IS NULL;

ALTER TABLE public.branches
  ALTER COLUMN school_id SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'branches_school_id_fkey'
      AND conrelid = 'public.branches'::regclass
  ) THEN
    ALTER TABLE public.branches
      ADD CONSTRAINT branches_school_id_fkey
      FOREIGN KEY (school_id) REFERENCES public.schools(id) ON DELETE RESTRICT;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_branches_school_status
  ON public.branches (school_id, status);

ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.schools TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.schools TO authenticated;

DROP POLICY IF EXISTS schools_active_public_read ON public.schools;
CREATE POLICY schools_active_public_read
  ON public.schools FOR SELECT TO anon, authenticated
  USING (status = 'active');

DROP POLICY IF EXISTS schools_admin_manage ON public.schools;
CREATE POLICY schools_admin_manage
  ON public.schools FOR ALL TO authenticated
  USING ((SELECT app_private.current_user_role()) = 'admin'::public.account_role)
  WITH CHECK ((SELECT app_private.current_user_role()) = 'admin'::public.account_role);

DROP POLICY IF EXISTS branches_school_public_read ON public.branches;
CREATE POLICY branches_school_public_read
  ON public.branches FOR SELECT TO anon, authenticated
  USING (status = 'active');

COMMIT;
