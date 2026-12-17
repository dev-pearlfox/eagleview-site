-- Eagle View test case dashboard (replaces the old project that no longer resolves).
-- Same trust model as before: the public test page and dashboard use the anon key with no login.

-- One row per tester submission (written by the test case page, read by the dashboard).
create table public.eagleview_qa (
  id           bigint generated always as identity primary key,
  tester       text,
  platform     text,
  display      text,
  version      text,
  answers      jsonb not null default '{}'::jsonb,   -- { "TC-001": "pass" | "fail" | ... }
  notes        jsonb not null default '{}'::jsonb,   -- { "TC-001": "tester note" }
  submitted_at timestamptz not null default now()
);

create index eagleview_qa_version_submitted_idx
  on public.eagleview_qa (version, submitted_at desc);

alter table public.eagleview_qa enable row level security;

-- The page only inserts and the dashboard only reads; there is deliberately no update or delete policy.
create policy "public can read qa results"
  on public.eagleview_qa for select
  using (true);

create policy "public can insert qa results"
  on public.eagleview_qa for insert
  with check (true);

-- Dashboard checkboxes: "corrected" and "tested ok" per TC (and per note).
-- note_key = '' for the row-level checkbox; tester__platform__submitted_at for one note.
create table public.eagleview_qa_dev_status (
  id          bigint generated always as identity primary key,
  tc_id       text not null,
  note_key    text not null default '',
  corrected   boolean not null default false,
  tested_ok   boolean not null default false,
  updated_at  timestamptz not null default now(),
  unique (tc_id, note_key)
);

alter table public.eagleview_qa_dev_status enable row level security;

create policy "public can read dev status"
  on public.eagleview_qa_dev_status for select
  using (true);

create policy "public can insert dev status"
  on public.eagleview_qa_dev_status for insert
  with check (true);

create policy "public can update dev status"
  on public.eagleview_qa_dev_status for update
  using (true)
  with check (true);

-- Table rights for the public key. Some projects (e.g. the license project) do not grant these by default.
-- Still no delete for anyone with the public key.
grant select, insert on public.eagleview_qa to anon;
grant select, insert, update on public.eagleview_qa_dev_status to anon;
