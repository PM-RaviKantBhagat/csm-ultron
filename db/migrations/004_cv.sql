-- CSM Ultron: CV import (contact details are stripped before storing)
alter table profiles add column if not exists cv_text text;
alter table profiles add column if not exists cv_imported_at timestamptz;
alter table stories drop constraint if exists stories_source_check;
alter table stories add constraint stories_source_check check (source in ('manual','interview','linkedin_import','cv'));
insert into schema_migrations (version) values ('004_cv') on conflict do nothing;
