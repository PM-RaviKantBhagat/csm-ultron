-- CSM Ultron: seed data (PRD 4.2, 4.6, 4.7)

insert into pillars (key, name, target_share, example_topic) values
  ('cs_strategy', 'Customer Success strategies and practical lessons', 0.30, 'Why customer onboarding fails'),
  ('leadership',  'Leadership and team management',                     0.20, 'Lessons from managing CS teams'),
  ('ai_in_cs',    'AI and the future of Customer Success',              0.20, 'How AI is changing CSM work'),
  ('career',      'Personal experiences and career lessons',            0.20, 'What 10 years in CS taught me'),
  ('opinions',    'Industry opinions and discussions',                  0.10, 'Why SaaS companies misunderstand churn')
on conflict (key) do update set name = excluded.name, target_share = excluded.target_share, example_topic = excluded.example_topic;

insert into banned_phrases (phrase) values
  ('leverage'), ('synergy'), ('game-changer'), ('game changer'), ('unlock'), ('delve'),
  ('in today''s fast-paced world'), ('orchestrate'), ('holistic'), ('paradigm'),
  ('let that sink in'), ('here''s the thing'), ('—')
on conflict (phrase) do nothing;

insert into creators (name, country, focus_areas) values
  ('Nick Mehta', 'US', '{leadership,cs_strategy}'),
  ('Lincoln Murphy', 'US', '{cs_strategy}'),
  ('Jay Nathan', 'US', '{leadership,cs_strategy}'),
  ('Kristi Faltorusso', 'US', '{leadership,career}'),
  ('Rachel Provan', 'UK', '{cs_strategy,ai_in_cs}'),
  ('Daphne Costa Lopes', 'OTHER', '{cs_strategy,career}'),
  ('Maranda Dziekonski', 'US', '{leadership,cs_strategy}')
on conflict (name) do nothing;

insert into schema_migrations (version) values ('002_seed') on conflict do nothing;
