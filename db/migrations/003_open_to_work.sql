-- CSM Ultron: open to work, recruiter conversations, learned style notes

alter table profiles add column if not exists open_to_work boolean not null default false;
alter table profiles add column if not exists availability jsonb not null default '{}';
alter table profiles add column if not exists style_notes jsonb not null default '[]';

insert into pillars (key, name, target_share, example_topic)
values ('open_to_work', 'Career update: what I bring and what I am looking for', 0, 'Why I love Customer Success and the role I want next')
on conflict (key) do nothing;

create table if not exists recruiter_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  name text not null,
  company text,
  person_type text not null default 'recruiter' check (person_type in ('recruiter','hiring_manager','cs_leader','other')),
  channel text not null default 'linkedin_dm' check (channel in ('linkedin_dm','linkedin_comment','email','referral','other')),
  started_by text not null default 'them' check (started_by in ('them','me')),
  source_post_id uuid references posts(id) on delete set null,
  status text not null default 'new' check (status in ('new','talking','interview','offer','closed')),
  role_title text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists recruiter_conversations_user_idx on recruiter_conversations (user_id, created_at desc);

insert into schema_migrations (version) values ('003_open_to_work') on conflict do nothing;
