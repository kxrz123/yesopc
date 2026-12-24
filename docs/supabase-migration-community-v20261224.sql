-- YesOPC 社区库表（可重复执行）
-- 覆盖创业者名片、项目、机会、动态互动、跨类型收藏、私信与榜单。

-- 兼容既有关注 / 文章收藏表
create table if not exists user_follows (
  user_id uuid not null references users(id) on delete cascade,
  follow_user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_follows_pk primary key (user_id, follow_user_id),
  constraint user_follows_not_self check (user_id <> follow_user_id)
);

create table if not exists user_article_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  article_id uuid not null references articles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_article_favorites_uniq unique (user_id, article_id)
);

alter table articles add column if not exists cover_image text;
alter table articles add column if not exists summary text;
alter table articles add column if not exists author_display text;
alter table articles add column if not exists is_original boolean not null default false;

create table if not exists user_profiles (
  user_id uuid primary key references users(id) on delete cascade,
  display_name text not null default '',
  role text not null default '',
  city text not null default '',
  bio text not null default '',
  skills jsonb not null default '[]'::jsonb,
  stage text not null default '起步期',
  avatar_index int not null default 1,
  open_to_collab boolean not null default true,
  updated_at timestamptz not null default now(),
  constraint user_profiles_avatar_chk check (avatar_index between 1 and 8),
  constraint user_profiles_stage_chk check (stage in ('起步期','验证期','增长期','稳定期'))
);

create table if not exists user_preferences (
  user_id uuid primary key references users(id) on delete cascade,
  open_to_collab boolean not null default true,
  quiet boolean not null default false,
  default_private boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  name text not null,
  summary text not null default '',
  about text not null default '',
  category text not null default 'AI 工具',
  stage text not null default '内测中',
  logo_index int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_projects_user_created on projects(user_id, created_at desc);
create index if not exists idx_projects_created on projects(created_at desc);

alter table notes add column if not exists title text not null default '';
alter table notes add column if not exists topic text not null default '';
alter table notes add column if not exists project_id uuid references projects(id) on delete set null;

create table if not exists note_likes (
  user_id uuid not null references users(id) on delete cascade,
  note_id uuid not null references notes(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint note_likes_pk primary key (user_id, note_id)
);
create index if not exists idx_note_likes_note on note_likes(note_id);

create table if not exists note_comments (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references notes(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_note_comments_note_created on note_comments(note_id, created_at);

create table if not exists opportunities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  title text not null,
  kind text not null default '项目合作',
  city text not null default '远程',
  pay text not null default '',
  description text not null default '',
  tags jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_opportunities_user_created on opportunities(user_id, created_at desc);
create index if not exists idx_opportunities_created on opportunities(created_at desc);

create table if not exists user_saves (
  user_id uuid not null references users(id) on delete cascade,
  target_type text not null,
  target_id uuid not null,
  created_at timestamptz not null default now(),
  constraint user_saves_pk primary key (user_id, target_type, target_id),
  constraint user_saves_type_chk check (target_type in ('post','article','project','opportunity'))
);
create index if not exists idx_user_saves_user_created on user_saves(user_id, created_at desc);

create table if not exists dm_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references users(id) on delete cascade,
  recipient_id uuid not null references users(id) on delete cascade,
  body text not null,
  opportunity_id uuid references opportunities(id) on delete set null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint dm_messages_not_self check (sender_id <> recipient_id)
);
create index if not exists idx_dm_messages_pair_created on dm_messages(sender_id, recipient_id, created_at);
create index if not exists idx_dm_messages_recipient_unread on dm_messages(recipient_id, read_at, created_at desc);

create table if not exists ranking_boards (
  id text primary key,
  name text not null,
  unit text not null,
  rule text not null,
  sort_order int not null default 0
);

create table if not exists ranking_items (
  id uuid primary key default gen_random_uuid(),
  board_id text not null references ranking_boards(id) on delete cascade,
  title text not null,
  category text not null default '',
  metric numeric not null default 0,
  detail text not null default '',
  memory text not null default '',
  sort_order int not null default 0
);
create index if not exists idx_ranking_items_board_sort on ranking_items(board_id, sort_order);

insert into ranking_boards (id, name, unit, rule, sort_order) values
  ('tools', '编程工具', '本周收藏', '按近 7 天站内收藏人数降序排列，每人只计一次。', 1),
  ('opensource', '开源项目', '新增 Star', '按近 7 天仓库新增的 Star 数降序排列。', 2),
  ('compute', '算力价格', '美元 / 小时', '按单卡每小时示例价格升序排列，未计存储和流量。不同型号的性能有差异。', 3)
on conflict (id) do nothing;

insert into ranking_items (board_id, title, category, metric, detail, memory, sort_order)
select * from (values
  ('tools', 'Cursor', 'AI 编辑器', 328, '在项目里直接修改代码，适合边读边改。', '', 1),
  ('tools', 'VS Code', '代码编辑器', 279, '通过扩展配置编辑、调试和远程开发环境。', '', 2),
  ('tools', 'Docker', '部署工具', 186, '把运行环境和应用一起打包，便于重复部署。', '', 3),
  ('tools', 'Postman', '接口调试', 143, '把多组接口请求存为集合，方便后续回归检查。', '', 4),
  ('tools', 'Notion', '文档协作', 92, '把产品文档、用户反馈和迭代计划放在一起。', '', 5),
  ('opensource', 'Ollama', 'Go', 1420, '在自己的电脑上试用和管理大语言模型。', '', 1),
  ('opensource', 'Supabase', 'TypeScript', 984, '为小型产品搭建数据库、身份验证和文件存储。', '', 2),
  ('opensource', 'LangChain', 'Python / TypeScript', 738, '把模型、检索和外部工具组合成应用流程。', '', 3),
  ('opensource', 'Next.js', 'TypeScript', 615, '用 React 开发带服务端渲染的 Web 应用。', '', 4),
  ('opensource', 'FastAPI', 'Python', 526, '通过类型声明生成接口文档和数据校验逻辑。', '', 5),
  ('compute', 'RunPod', 'RTX 4090', 0.6, '全球节点', '24 GB', 1),
  ('compute', 'Azure', 'NVIDIA T4', 0.7, '美国、欧洲', '16 GB', 2),
  ('compute', 'AWS', 'NVIDIA L4', 0.9, '美国、欧洲', '24 GB', 3),
  ('compute', 'Lambda', 'NVIDIA A10', 1.1, '美国', '24 GB', 4),
  ('compute', 'GCP', 'NVIDIA A100', 3.8, '美国', '40 GB', 5)
) as seed(board_id, title, category, metric, detail, memory, sort_order)
where not exists (select 1 from ranking_items);
