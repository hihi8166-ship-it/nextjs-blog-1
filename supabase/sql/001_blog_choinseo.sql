-- 농막·민박 허가노트(choinseo.site) 전용 구역 만들기 — Supabase 프로젝트 myplatformlab
-- 한 번만 실행한다. 새 스키마 blog_choinseo와 새 버킷 choinseo-images만 만들고 다른 블로그의 표는 건드리지 않는다.
-- 중간에 오류가 나면 전체가 취소되고, 같은 이름의 스키마나 버킷이 이미 있으면 멈춘다.

begin;

create schema blog_choinseo;

-- 1. 글
create table blog_choinseo.posts (
  slug            text primary key check (slug <> ''),
  status          text not null check (status in ('scheduled', 'held')),  -- 예약·공개 | 보류(검증 미통과)
  title           text not null check (title <> ''),
  description     text not null default '',
  category        text not null,
  tags            jsonb not null default '[]'::jsonb check (jsonb_typeof(tags) = 'array'),
  publish_at      timestamptz not null,                 -- 이 시각이 지나야 공개
  updated_at      timestamptz not null,                 -- 화면에 보이는 수정일 (본문을 고쳤을 때만 직접 바꾼다)
  thumbnail       text,
  thumbnail_alt   text,
  images          jsonb not null default '[]'::jsonb check (jsonb_typeof(images) = 'array'),
  ai_model        text,
  topic_key       text,
  checked_date    date,                                 -- 법령 원문 확인 날짜
  scope           text,
  sources         jsonb not null default '[]'::jsonb check (jsonb_typeof(sources) = 'array'),
  human_reviewed  boolean not null default false,
  review_notes    jsonb not null default '[]'::jsonb check (jsonb_typeof(review_notes) = 'array'),  -- 보류 사유
  run_key         text unique,                          -- 만든 회차. 한 회차에 글 하나
  content         text not null,                        -- 본문 (Markdown)
  created_at      timestamptz not null default now()
);
create index posts_status_publish_idx on blog_choinseo.posts (status, publish_at desc);

-- 2. 발행 회차별 실행 기록
create table blog_choinseo.runs (
  run_key             text primary key,                 -- 예: 2026-12-05T08:00+09:00
  slot_at             timestamptz not null,
  status              text not null check (status in ('running', 'scheduled', 'held', 'skipped', 'failed')),
  attempts            integer not null default 0,
  trigger             text,
  github_run          text,
  started_at          timestamptz,
  finished_at         timestamptz,
  topic_key           text,
  slug                text,
  url                 text,
  ai_model            text,
  error_kind          text,
  error               text,
  notes               jsonb not null default '[]'::jsonb,
  publish_status      text check (publish_status in ('published', 'failed', 'not_published')),
  publish_error       text,
  publish_checked_at  timestamptz
);
create index runs_slot_idx on blog_choinseo.runs (slot_at desc);

-- 3. RLS: 방문자는 예약 상태이고 발행 시각이 지난 글만 읽는다. runs는 규칙이 없어 읽지 못한다
alter table blog_choinseo.posts enable row level security;
alter table blog_choinseo.runs  enable row level security;
create policy "공개된 글만 읽기" on blog_choinseo.posts
  for select to anon, authenticated
  using (status = 'scheduled' and publish_at <= now());

-- 4. 접근 권한 (방문자에게 보류 사유·회차는 주지 않는다. 서버에는 삭제 권한을 주지 않는다)
grant usage on schema blog_choinseo to anon, authenticated, service_role;
grant select (slug, status, title, description, category, tags, publish_at, updated_at, thumbnail, thumbnail_alt,
              images, ai_model, topic_key, checked_date, scope, sources, human_reviewed, content)
  on blog_choinseo.posts to anon, authenticated;
grant select, insert, update on blog_choinseo.posts, blog_choinseo.runs to service_role;

-- 5. 전용 이미지 버킷 (5MB 이하 WebP, 업로드는 서버에서만)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('choinseo-images', 'choinseo-images', true, 5242880, array['image/webp']);

commit;
