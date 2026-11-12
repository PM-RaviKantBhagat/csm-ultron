-- CSM Ultron: job applications (fit verdict, tailored CV, cover letter)
create table if not exists applications (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  company text,
  job_title text,
  job_url text,
  jd_text text not null,
  fit jsonb,
  tailored_cv jsonb,
  cover_letter text,
  status text not null default 'draft' check (status in ('draft','applied','interviewing','rejected','offer','not_applying')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists applications_user_idx on applications (user_id, created_at desc);
insert into schema_migrations (version) values ('005_applications') on conflict do nothing;
