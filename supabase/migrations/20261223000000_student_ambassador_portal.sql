-- Student Ambassador Program Portal schema
-- Follows Supabase Postgres best practices: RLS on all exposed tables,
-- indexed FKs/filters, TO authenticated policies with (select auth.uid()),
-- and USING + WITH CHECK on UPDATE policies.

create table if not exists public.ambassadors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  ambassador_code text unique not null,
  full_name text not null,
  email text not null,
  mobile text not null,
  college text not null,
  department text,
  year_of_study text,
  city text,
  linkedin_url text,
  instagram_handle text,
  photo_url text,
  poster_linkedin_url text,
  poster_proof_url text,
  upi_id text,
  points integer not null default 0 check (points >= 0 and points <= 120),
  status text not null default 'active' check (status in ('active', 'inactive', 'pending')),
  verified_at timestamptz default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ambassadors_user_id on public.ambassadors(user_id);
create index if not exists idx_ambassadors_code on public.ambassadors(ambassador_code);
create index if not exists idx_ambassadors_status on public.ambassadors(status);

create table if not exists public.ambassador_task_submissions (
  id uuid primary key default gen_random_uuid(),
  ambassador_id uuid not null references public.ambassadors(id) on delete cascade,
  task_number smallint not null check (task_number between 1 and 5),
  points_awarded integer not null check (points_awarded >= 0 and points_awarded <= 40),
  text_response text,
  proof_urls jsonb not null default '[]'::jsonb,
  video_url text,
  video_meta jsonb,
  college_audience_count integer,
  status text not null default 'submitted' check (status in ('submitted', 'approved', 'rejected')),
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (ambassador_id, task_number)
);

create index if not exists idx_ambassador_tasks_ambassador_id on public.ambassador_task_submissions(ambassador_id);
create index if not exists idx_ambassador_tasks_status on public.ambassador_task_submissions(status);

create table if not exists public.ambassador_student_referrals (
  id uuid primary key default gen_random_uuid(),
  ambassador_code text not null,
  student_name text not null,
  student_email text,
  student_mobile text,
  program_type text not null check (program_type in ('hr', 'software')),
  payment_id text,
  amount_paid_inr integer not null default 0,
  commission_inr integer not null default 0,
  status text not null default 'verified' check (status in ('pending', 'verified', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists idx_ambassador_referrals_code on public.ambassador_student_referrals(ambassador_code);
create index if not exists idx_ambassador_referrals_status on public.ambassador_student_referrals(status);

create table if not exists public.ambassador_project_registrations (
  id uuid primary key default gen_random_uuid(),
  ambassador_code text not null,
  client_or_student_name text not null,
  mobile text not null,
  domain text not null,
  project_type text not null check (project_type in ('student', 'client')),
  duration text not null,
  cost_inr integer not null check (cost_inr in (5000, 7000, 10000)),
  commission_inr integer not null check (commission_inr in (500, 700, 1000)),
  team_members text,
  project_details text not null,
  deliverables jsonb not null default '["Source Code", "PPT", "Manual"]'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_notes text,
  validated_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_ambassador_projects_code on public.ambassador_project_registrations(ambassador_code);
create index if not exists idx_ambassador_projects_status on public.ambassador_project_registrations(status);

create table if not exists public.ambassador_certificate_unlocks (
  id uuid primary key default gen_random_uuid(),
  ambassador_id uuid not null references public.ambassadors(id) on delete cascade,
  milestone_number smallint not null check (milestone_number between 1 and 6),
  certificate_code text unique not null,
  linkedin_post_url text,
  linkedin_proof_url text,
  status text not null default 'proof_submitted' check (status in ('proof_submitted', 'verified', 'rejected')),
  unlocked_at timestamptz not null default now(),
  unique (ambassador_id, milestone_number)
);

create index if not exists idx_ambassador_certs_ambassador_id on public.ambassador_certificate_unlocks(ambassador_id);

create table if not exists public.ambassador_payout_requests (
  id uuid primary key default gen_random_uuid(),
  ambassador_id uuid not null references public.ambassadors(id) on delete cascade,
  ambassador_code text not null,
  upi_id text not null,
  amount_inr integer not null check (amount_inr > 0),
  status text not null default 'pending' check (status in ('pending', 'processing', 'paid', 'rejected')),
  transaction_ref text,
  expected_payout_date date not null default ((now() + interval '10 days')::date),
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_ambassador_payouts_ambassador_id on public.ambassador_payout_requests(ambassador_id);
create index if not exists idx_ambassador_payouts_status on public.ambassador_payout_requests(status);

-- Enable RLS on all tables
alter table public.ambassadors enable row level security;
alter table public.ambassador_task_submissions enable row level security;
alter table public.ambassador_student_referrals enable row level security;
alter table public.ambassador_project_registrations enable row level security;
alter table public.ambassador_certificate_unlocks enable row level security;
alter table public.ambassador_payout_requests enable row level security;

-- ambassadors policies
create policy "ambassadors_select_own_or_admin"
  on public.ambassadors for select to authenticated
  using (user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'));

create policy "ambassadors_insert_own_or_admin"
  on public.ambassadors for insert to authenticated
  with check (user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'));

-- Allow public Apply Now onboarding form submissions (strictly constrained to initial zero-point state)
create policy "ambassadors_insert_public_application"
  on public.ambassadors for insert to anon
  with check (
    user_id is null
    and points = 0
    and status = 'active'
    and length(trim(full_name)) >= 2
    and length(trim(email)) >= 5
    and length(trim(mobile)) >= 6
    and length(trim(college)) >= 2
    and length(trim(ambassador_code)) >= 6
  );

create policy "ambassadors_update_own_or_admin"
  on public.ambassadors for update to authenticated
  using (user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'))
  with check (user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'));

-- ambassador_task_submissions policies
create policy "ambassador_tasks_select_own_or_admin"
  on public.ambassador_task_submissions for select to authenticated
  using (
    exists (select 1 from public.ambassadors a where a.id = ambassador_id and a.user_id = (select auth.uid()))
    or public.has_role((select auth.uid()), 'admin')
  );

create policy "ambassador_tasks_insert_own_or_admin"
  on public.ambassador_task_submissions for insert to authenticated
  with check (
    exists (select 1 from public.ambassadors a where a.id = ambassador_id and a.user_id = (select auth.uid()))
    or public.has_role((select auth.uid()), 'admin')
  );

create policy "ambassador_tasks_update_own_or_admin"
  on public.ambassador_task_submissions for update to authenticated
  using (
    exists (select 1 from public.ambassadors a where a.id = ambassador_id and a.user_id = (select auth.uid()))
    or public.has_role((select auth.uid()), 'admin')
  )
  with check (
    exists (select 1 from public.ambassadors a where a.id = ambassador_id and a.user_id = (select auth.uid()))
    or public.has_role((select auth.uid()), 'admin')
  );

-- ambassador_student_referrals policies
create policy "ambassador_referrals_select_own_or_admin"
  on public.ambassador_student_referrals for select to authenticated
  using (
    exists (select 1 from public.ambassadors a where a.ambassador_code = ambassador_code and a.user_id = (select auth.uid()))
    or public.has_role((select auth.uid()), 'admin')
  );

create policy "ambassador_referrals_insert_auth"
  on public.ambassador_student_referrals for insert to authenticated
  with check (true);

create policy "ambassador_referrals_update_admin"
  on public.ambassador_student_referrals for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'))
  with check (public.has_role((select auth.uid()), 'admin'));

-- ambassador_project_registrations policies
create policy "ambassador_projects_select_own_or_admin"
  on public.ambassador_project_registrations for select to authenticated
  using (
    exists (select 1 from public.ambassadors a where a.ambassador_code = ambassador_code and a.user_id = (select auth.uid()))
    or public.has_role((select auth.uid()), 'admin')
  );

create policy "ambassador_projects_insert_auth"
  on public.ambassador_project_registrations for insert to authenticated
  with check (true);

create policy "ambassador_projects_update_admin"
  on public.ambassador_project_registrations for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'))
  with check (public.has_role((select auth.uid()), 'admin'));

-- ambassador_certificate_unlocks policies
create policy "ambassador_certs_select_own_or_admin"
  on public.ambassador_certificate_unlocks for select to authenticated
  using (
    exists (select 1 from public.ambassadors a where a.id = ambassador_id and a.user_id = (select auth.uid()))
    or public.has_role((select auth.uid()), 'admin')
  );

create policy "ambassador_certs_insert_own_or_admin"
  on public.ambassador_certificate_unlocks for insert to authenticated
  with check (
    exists (select 1 from public.ambassadors a where a.id = ambassador_id and a.user_id = (select auth.uid()))
    or public.has_role((select auth.uid()), 'admin')
  );

create policy "ambassador_certs_update_admin"
  on public.ambassador_certificate_unlocks for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'))
  with check (public.has_role((select auth.uid()), 'admin'));

-- ambassador_payout_requests policies
create policy "ambassador_payouts_select_own_or_admin"
  on public.ambassador_payout_requests for select to authenticated
  using (
    exists (select 1 from public.ambassadors a where a.id = ambassador_id and a.user_id = (select auth.uid()))
    or public.has_role((select auth.uid()), 'admin')
  );

create policy "ambassador_payouts_insert_own"
  on public.ambassador_payout_requests for insert to authenticated
  with check (
    exists (select 1 from public.ambassadors a where a.id = ambassador_id and a.user_id = (select auth.uid()))
    or public.has_role((select auth.uid()), 'admin')
  );

create policy "ambassador_payouts_update_admin"
  on public.ambassador_payout_requests for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'))
  with check (public.has_role((select auth.uid()), 'admin'));

-- Storage bucket for compressed proof images & videos
insert into storage.buckets (id, name, public)
values ('ambassador-proofs', 'ambassador-proofs', false)
on conflict (id) do nothing;

create policy "ambassador_proofs_insert_auth"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'ambassador-proofs');

create policy "ambassador_proofs_select_auth"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'ambassador-proofs'
    and (
      owner = (select auth.uid())
      or public.has_role((select auth.uid()), 'admin')
    )
  );

create policy "ambassador_proofs_update_auth"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'ambassador-proofs'
    and (
      owner = (select auth.uid())
      or public.has_role((select auth.uid()), 'admin')
    )
  )
  with check (
    bucket_id = 'ambassador-proofs'
    and (
      owner = (select auth.uid())
      or public.has_role((select auth.uid()), 'admin')
    )
  );
