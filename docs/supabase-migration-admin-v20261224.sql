-- YesOPC 管理后台：管理员标记、停用账号、内容隐藏与审核日志。

alter table users add column if not exists is_admin boolean not null default false;
alter table users add column if not exists disabled boolean not null default false;

alter table notes add column if not exists hidden boolean not null default false;
alter table articles add column if not exists hidden boolean not null default false;
alter table projects add column if not exists hidden boolean not null default false;
alter table opportunities add column if not exists hidden boolean not null default false;
alter table note_comments add column if not exists hidden boolean not null default false;

create table if not exists moderation_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references users(id) on delete cascade,
  target_type text not null,
  target_id text not null,
  action text not null,
  reason text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_moderation_logs_created on moderation_logs(created_at desc);
create index if not exists idx_notes_hidden_created on notes(hidden, created_at desc);
create index if not exists idx_projects_hidden_created on projects(hidden, created_at desc);
create index if not exists idx_opportunities_hidden_created on opportunities(hidden, created_at desc);
