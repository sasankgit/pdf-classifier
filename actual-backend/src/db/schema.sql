-- Run this once in the Supabase SQL editor.

create table if not exists bulk_uploads (
  id uuid primary key default gen_random_uuid(),
  uploaded_at timestamptz not null default now(),
  file_count int not null default 0,       -- accepted (non-duplicate) count
  submitted_count int not null default 0,  -- total files user attempted to upload
  label text
);

create table if not exists pdf_records (
  id uuid primary key default gen_random_uuid(),
  bulk_id uuid references bulk_uploads(id) on delete cascade,
  file_hash text not null,                 -- sha256 of raw pdf bytes - dedup primary key
  doi text,                                -- secondary logical key (nullable)
  fallback_key text,                       -- normalized title+first_author+year, used when doi is missing
  file_name text not null,
  title text,
  authors text,
  published_date text,
  abstract text,
  storage_path text not null,
  original_size_bytes bigint not null,
  compressed_size_bytes bigint not null,
  status text not null default 'pending',  -- pending | include | exclude | unsure
  decided_by text,                         -- which model/preset produced the final status
  uploaded_at timestamptz not null default now(),
  classified_at timestamptz,
  deleted boolean not null default false
);

create unique index if not exists pdf_records_hash_uniq on pdf_records(file_hash) where deleted = false;
create index if not exists pdf_records_doi_idx on pdf_records(doi) where deleted = false;
create index if not exists pdf_records_fallback_idx on pdf_records(fallback_key) where deleted = false;
create index if not exists pdf_records_bulk_idx on pdf_records(bulk_id);

create table if not exists classification_runs (
  id uuid primary key default gen_random_uuid(),
  bulk_id uuid references bulk_uploads(id),
  preset text not null,
  config jsonb not null,
  status text not null default 'running', -- running | cancelled | completed
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create table if not exists classification_results (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references classification_runs(id) on delete cascade,
  record_id uuid references pdf_records(id) on delete cascade,
  column_label text not null,   -- e.g. "claude", "chatgpt", "gemini", "model_1"
  model_used text not null,
  decision text,                -- Include | Exclude | Uncertain
  raw_response text,
  attempt_count int not null default 0,
  created_at timestamptz not null default now()
);
