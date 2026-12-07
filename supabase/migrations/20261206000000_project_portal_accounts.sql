-- Project Login Accounts for Student (STP-001), Client (CLP-001), Company (CMP-001)
-- Note: Local migration file in feature branch; do not deploy to live server until ready.

CREATE TABLE IF NOT EXISTS public.project_portal_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_account_id TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('student', 'client', 'company')),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  mobile TEXT,
  organization TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  last_login_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, category)
);

ALTER TABLE public.project_portal_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "project_portal_accounts_select_own_or_admin"
  ON public.project_portal_accounts FOR SELECT
  USING (
    auth.uid() = user_id
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "project_portal_accounts_insert_own"
  ON public.project_portal_accounts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "project_portal_accounts_update_own_or_admin"
  ON public.project_portal_accounts FOR UPDATE
  USING (
    auth.uid() = user_id
    OR public.has_role(auth.uid(), 'admin')
  );
