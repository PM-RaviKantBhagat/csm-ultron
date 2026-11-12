-- CSM Ultron: initial schema (PRD section 6.2)
-- user_id is the Neon Auth user id (text). Every app query filters by user_id on the server.

create extension if not exists pgcrypto;

-- ---------- Candidate ----------
create table if not exists profiles (
  user_id text primary key,
  name text,
  title text,
  years_exp int,
  location text,
  target_roles text[] not null default '{}',
  target_countries text[] not null default '{IN,UK,US}',
  career_history jsonb not null default '[]',
  achievements jsonb not null default '[]',
  opinions jsonb not null default '[]',
  avoid_topics text[] not null default '{}',
  banned_names text[] not null default '{}',
  style_prefs jsonb not null default '{"emoji": false, "max_hashtags": 3, "min_words": 120, "max_words": 220}',
  primary_audience text not null default 'IN' check (primary_audience in ('IN','UK','US')),
  linkedin_sub text,
  updated_at timestamptz not null default now()
);

create table if not exists stories (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  title text not null,
  body text not null,
  tags text[] not null default '{}',
  times_used int not null default 0,
  last_used_at timestamptz,
  source text not null default 'manual' check (source in ('manual','interview','linkedin_import')),
  created_at timestamptz not null default now()
);
create index if not exists stories_user_idx on stories (user_id);

create table if not exists voice_samples (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  text text not null,
  source text not null default 'manual' check (source in ('manual','edited_post','linkedin_import')),
  created_at timestamptz not null default now()
);
create index if not exists voice_samples_user_idx on voice_samples (user_id);

create table if not exists interview_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  started_at timestamptz not null default now(),
  messages jsonb not null default '[]',
  extracted jsonb,
  status text not null default 'in_progress' check (status in ('in_progress','pending_review','approved','discarded'))
);
create index if not exists interview_sessions_user_idx on interview_sessions (user_id);

create table if not exists linkedin_imports (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  uploaded_at timestamptz not null default now(),
  posts_count int not null default 0,
  posts jsonb not null default '[]',
  profile jsonb,
  audit_report jsonb,
  status text not null default 'parsed' check (status in ('parsed','audited','failed'))
);
create index if not exists linkedin_imports_user_idx on linkedin_imports (user_id);

-- ---------- Content intelligence ----------
create table if not exists creators (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  linkedin_url text,
  country text check (country in ('IN','UK','US','OTHER')),
  focus_areas text[] not null default '{}',
  posting_freq text,
  active boolean not null default true
);

create table if not exists creator_posts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references creators(id) on delete cascade,
  url text,
  posted_at timestamptz,
  excerpt text check (char_length(excerpt) <= 200),
  topic text,
  pillar text,
  hook_type text,
  structure text,
  length_words int,
  reactions int,
  comments int,
  discussion_quality text,
  analysed_at timestamptz
);

create table if not exists pattern_reports (
  id uuid primary key default gen_random_uuid(),
  week_start date not null unique,
  summary jsonb not null
);

create table if not exists news_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  source text,
  url text unique,
  published_at timestamptz,
  summary text,
  topic_tags text[] not null default '{}',
  fetched_at timestamptz not null default now()
);

create table if not exists pillars (
  key text primary key,
  name text not null,
  target_share numeric not null,
  example_topic text
);

create table if not exists banned_phrases (
  id serial primary key,
  phrase text not null unique
);

-- ---------- Daily posts ----------
create table if not exists generation_runs (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  run_at timestamptz not null default now(),
  pillar text,
  model text,
  status text not null default 'running' check (status in ('running','done','failed')),
  error text
);
create index if not exists generation_runs_user_idx on generation_runs (user_id, run_at desc);

create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references generation_runs(id) on delete set null,
  user_id text not null,
  topic text,
  pillar text references pillars(key),
  format text,
  hook_type text,
  skills_shown text[] not null default '{}',
  story_id uuid references stories(id) on delete set null,
  body text not null,
  final_body text,
  is_best_pick boolean not null default false,
  best_pick_reason text,
  quality jsonb,
  suggested_time timestamptz,
  backup_time timestamptz,
  status text not null default 'draft' check (status in ('draft','published','skipped')),
  linkedin_url text,
  published_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists posts_user_idx on posts (user_id, created_at desc);

create table if not exists post_events (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts(id) on delete cascade,
  event text not null check (event in ('shown','picked','skipped','edited','copied','published')),
  diff jsonb,
  created_at timestamptz not null default now()
);

create table if not exists post_metrics (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts(id) on delete cascade,
  impressions int,
  reactions int,
  comments int,
  relevant_comments int,
  profile_visits int,
  recruiter_messages int,
  recorded_at timestamptz not null default now()
);

create table if not exists weekly_outcomes (
  user_id text not null,
  week_start date not null,
  recruiter_visits int,
  relevant_requests int,
  recruiter_convos int,
  interviews int,
  offers int,
  followers_cs int,
  primary key (user_id, week_start)
);

create table if not exists learning_weights (
  user_id text not null,
  dimension text not null check (dimension in ('topic','pillar','format','hook','post_hour','post_weekday','skill')),
  key text not null,
  weight numeric not null default 1,
  samples int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, dimension, key)
);

-- ---------- Career tools ----------
create table if not exists people (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  name text not null,
  title text,
  company text,
  country text,
  linkedin_url text,
  relevance_note text,
  status text not null default 'to_connect' check (status in ('to_connect','request_sent','connected','talking')),
  connection_note text,
  created_at timestamptz not null default now()
);

create table if not exists job_sources (
  company text primary key,
  domain text,
  category text,
  hq text,
  ats text not null,
  board text not null,
  verified boolean not null default false,
  open_jobs int,
  last_checked_at timestamptz,
  last_error text
);

create table if not exists jobs (
  id text primary key, /* ats:board:job_id from the jobs MCP server */
  company text not null,
  ats text not null,
  board text not null,
  title text not null,
  location text,
  regions text[] not null default '{}',
  remote boolean not null default false,
  department text,
  posted_at timestamptz,
  url text not null,
  salary text,
  description text,
  seniority text,
  cs_score int not null default 0,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  closed_at timestamptz
);
create index if not exists jobs_open_idx on jobs (closed_at, cs_score desc);

-- Per-user view of a job: fit score and pipeline status
create table if not exists job_tracking (
  user_id text not null,
  job_id text not null references jobs(id) on delete cascade,
  fit_score int,
  fit_reason text,
  status text not null default 'new' check (status in ('new','saved','applied','interviewing','rejected','offer','hidden')),
  updated_at timestamptz not null default now(),
  primary key (user_id, job_id)
);

create table if not exists contacts (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  job_id text references jobs(id) on delete set null,
  company text,
  name text not null,
  title text,
  linkedin_url text,
  email text,
  email_status text,
  source text,
  contacted_at timestamptz,
  reply_status text
);

create table if not exists cv_versions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  job_id text references jobs(id) on delete set null,
  content jsonb not null,
  ats_score int,
  review jsonb,
  file_key text,
  outcome text,
  created_at timestamptz not null default now()
);

create table if not exists schema_migrations (
  version text primary key,
  applied_at timestamptz not null default now()
);
insert into schema_migrations (version) values ('001_init') on conflict do nothing;
