-- YesOPC 内容域基础库表（可重复执行）
-- 供 API 启动迁移使用；社区扩展见 community.sql。

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  username text not null,
  email text,
  password_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint users_username_uniq unique (username),
  constraint users_email_uniq unique (email)
);

drop trigger if exists trg_users_updated_at on users;
create trigger trg_users_updated_at
before update on users
for each row execute function set_updated_at();

create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null,
  expires_at timestamptz not null
);
create index if not exists idx_sessions_user_id on sessions(user_id);

create table if not exists notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  content_text text not null,
  visibility text not null default 'private',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notes_visibility_chk check (visibility in ('private','public'))
);
drop trigger if exists trg_notes_updated_at on notes;
create trigger trg_notes_updated_at
before update on notes
for each row execute function set_updated_at();
create index if not exists idx_notes_user_created_at on notes(user_id, created_at desc);

create table if not exists tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  name text not null,
  name_norm text,
  created_at timestamptz not null default now()
);
create index if not exists idx_tags_user_id on tags(user_id);
alter table tags add column if not exists name_norm text;

update tags
set name_norm = lower(
  regexp_replace(
    regexp_replace(trim(name), '^#+', ''),
    '\s+',
    ' ',
    'g'
  )
)
where name_norm is null or name_norm = '';

alter table tags alter column name_norm set not null;
alter table tags drop constraint if exists tags_user_name_uniq;
create unique index if not exists tags_name_norm_uniq_idx on tags (name_norm);

create table if not exists note_tags (
  note_id uuid not null references notes(id) on delete cascade,
  tag_id uuid not null references tags(id) on delete cascade,
  constraint note_tags_pk primary key (note_id, tag_id)
);
create index if not exists idx_note_tags_tag_id on note_tags(tag_id);

create table if not exists articles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  title text not null,
  body_html text not null,
  cover_image text,
  summary text,
  author_display text,
  is_original boolean not null default false,
  status text not null default 'draft',
  published_at timestamptz,
  read_count bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint articles_status_chk check (status in ('draft','published'))
);
drop trigger if exists trg_articles_updated_at on articles;
create trigger trg_articles_updated_at
before update on articles
for each row execute function set_updated_at();
create index if not exists idx_articles_user_status_updated on articles(user_id, status, updated_at desc);
create index if not exists idx_articles_published_at on articles(published_at);

alter table articles add column if not exists cover_image text;
alter table articles add column if not exists summary text;
alter table articles add column if not exists author_display text;
alter table articles add column if not exists is_original boolean not null default false;

create table if not exists article_reads (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references articles(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  read_date date not null,
  created_at timestamptz not null default now(),
  constraint article_reads_uniq unique (article_id, user_id, read_date)
);
create index if not exists idx_article_reads_article_date on article_reads(article_id, read_date desc);
create index if not exists idx_article_reads_user_date on article_reads(user_id, read_date desc);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_notifications_user_created on notifications(user_id, created_at desc);

create table if not exists notification_user_state (
  notification_id uuid not null references notifications(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  read_at timestamptz,
  archived_at timestamptz,
  constraint notification_user_state_pk primary key (notification_id, user_id)
);
create index if not exists idx_notification_user_state_user on notification_user_state(user_id);

create table if not exists files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  storage_key text not null,
  original_name text,
  mime text,
  size_bytes bigint,
  created_at timestamptz not null default now()
);
create index if not exists idx_files_user on files(user_id);

create table if not exists article_attachments (
  article_id uuid not null references articles(id) on delete cascade,
  file_id uuid not null references files(id) on delete cascade,
  sort_order integer not null default 0,
  constraint article_attachments_pk primary key (article_id, file_id)
);
create index if not exists idx_article_attachments_article_sort on article_attachments(article_id, sort_order);

create table if not exists note_attachments (
  note_id uuid not null references notes(id) on delete cascade,
  file_id uuid not null references files(id) on delete cascade,
  sort_order integer not null default 0,
  constraint note_attachments_pk primary key (note_id, file_id)
);
create index if not exists idx_note_attachments_note_sort on note_attachments(note_id, sort_order);

create table if not exists user_follows (
  user_id uuid not null references users(id) on delete cascade,
  follow_user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_follows_pk primary key (user_id, follow_user_id),
  constraint user_follows_not_self check (user_id <> follow_user_id)
);
create index if not exists idx_user_follows_follow_user on user_follows(follow_user_id, created_at desc);

create table if not exists user_article_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  article_id uuid not null references articles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_article_favorites_uniq unique (user_id, article_id)
);
create index if not exists idx_user_article_favorites_user_created on user_article_favorites(user_id, created_at desc);
create index if not exists idx_user_article_favorites_article on user_article_favorites(article_id);
