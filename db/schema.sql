-- Digital Lab: схема БД (идемпотентная). Выполните целиком в Neon → SQL Editor.

CREATE TABLE IF NOT EXISTS event (
  id int PRIMARY KEY DEFAULT 1,
  stage text NOT NULL DEFAULT 'register',
  stage_started_at timestamptz NOT NULL DEFAULT now(),
  timer_end timestamptz,
  timer_sec int NOT NULL DEFAULT 0,
  board_screen text NOT NULL DEFAULT 'welcome',
  board_ref text,
  voting text NOT NULL DEFAULT 'closed',
  results_shown boolean NOT NULL DEFAULT false,
  cloud_frozen boolean NOT NULL DEFAULT false,
  closed boolean NOT NULL DEFAULT false,
  board_timer_end timestamptz,
  board_timer_sec int NOT NULL DEFAULT 0,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb
);

INSERT INTO event (id) VALUES (1) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS participants (
  id text PRIMARY KEY,
  n serial,
  name text NOT NULL,
  school text NOT NULL,
  subject text,
  device text,
  lang text NOT NULL DEFAULT 'kk',
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  step text NOT NULL DEFAULT 'discovery',
  diag_status text NOT NULL DEFAULT 'none',
  diag_level text,
  diag_consent boolean NOT NULL DEFAULT false,
  tech text,
  tech_changes int NOT NULL DEFAULT 0,
  ai text,
  ai_changes int NOT NULL DEFAULT 0,
  format text NOT NULL DEFAULT 'online',
  topic text,
  manual_status text,
  external boolean NOT NULL DEFAULT false,
  ext_at timestamptz,
  consent_publish boolean NOT NULL DEFAULT false,
  show_name boolean NOT NULL DEFAULT false,
  vote_locked boolean NOT NULL DEFAULT false,
  words_done boolean NOT NULL DEFAULT false,
  feedback_done boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS tokens (
  hash text PRIMARY KEY,
  participant_id text NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  label text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS join_codes (
  code text PRIMARY KEY,
  participant_id text NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  used boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS attempts (
  id bigserial PRIMARY KEY,
  kind text NOT NULL,
  key text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS prompts (
  participant_id text NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  tech text NOT NULL,
  params jsonb,
  original text,
  final_text text,
  is_final boolean NOT NULL DEFAULT false,
  techs text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (participant_id, tech)
);

CREATE TABLE IF NOT EXISTS products (
  id text PRIMARY KEY,
  participant_id text NOT NULL UNIQUE REFERENCES participants(id) ON DELETE CASCADE,
  title text NOT NULL,
  subject text,
  grade text,
  tech text,
  ai text,
  description text,
  format text,
  url text,
  html text,
  html_name text,
  cover text,
  prompt_text text,
  consent boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'submitted',
  note text,
  shown boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS help_requests (
  id bigserial PRIMARY KEY,
  participant_id text NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  reason text NOT NULL,
  detail text,
  step text,
  tech text,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS votes (
  participant_id text NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  nomination text NOT NULL,
  product_id text NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (participant_id, nomination)
);

CREATE TABLE IF NOT EXISTS favs (
  participant_id text NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  product_id text NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  PRIMARY KEY (participant_id, product_id)
);

CREATE TABLE IF NOT EXISTS words (
  id bigserial PRIMARY KEY,
  participant_id text REFERENCES participants(id) ON DELETE CASCADE,
  word text NOT NULL,
  norm text NOT NULL,
  hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS feedback (
  id bigserial PRIMARY KEY,
  participant_id text REFERENCES participants(id) ON DELETE SET NULL,
  useful int,
  confident int,
  techs jsonb,
  liked text,
  suggestion text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS activity (
  id bigserial PRIMARY KEY,
  participant_id text REFERENCES participants(id) ON DELETE CASCADE,
  type text NOT NULL,
  data jsonb,
  at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS activity_p ON activity(participant_id, at);

CREATE INDEX IF NOT EXISTS attempts_k ON attempts(kind, key, at);

ALTER TABLE event ADD COLUMN IF NOT EXISTS timer_paused int;

ALTER TABLE event ADD COLUMN IF NOT EXISTS total_end timestamptz;

ALTER TABLE event ADD COLUMN IF NOT EXISTS total_paused int;

ALTER TABLE event ADD COLUMN IF NOT EXISTS event_no int NOT NULL DEFAULT 1;

ALTER TABLE products ADD COLUMN IF NOT EXISTS readiness text NOT NULL DEFAULT 'ready';

ALTER TABLE products ADD COLUMN IF NOT EXISTS techs text;

ALTER TABLE participants ADD COLUMN IF NOT EXISTS vote_abstain boolean NOT NULL DEFAULT false;

ALTER TABLE participants ADD COLUMN IF NOT EXISTS ext_count int NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS archives (
  id bigserial PRIMARY KEY,
  title text,
  event_date text,
  participants int NOT NULL DEFAULT 0,
  works int NOT NULL DEFAULT 0,
  data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
