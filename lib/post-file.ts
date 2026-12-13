// 글 파일(content/posts/<slug>.md, content/drafts/<slug>.md) 형식: YAML frontmatter + Markdown 본문.
// 화면(lib/posts.ts)과 발행 스크립트(scripts/auto-post)가 함께 쓰므로 Node 타입 제거로 실행 가능한 문법만 쓴다.

import { parse, stringify } from "yaml";

/** 글에 쓴 이미지의 출처·라이선스 */
export type PostImage = {
  role: "hero" | "inline";
  url: string;
  alt: string;
  source: string;
  author?: string;
  pageURL?: string;
  license?: string;
  licenseURL?: string;
};

/** 근거 자료 (국가법령정보센터 법령 원문의 조문) */
export type PostSource = {
  title: string;
  url: string;
  effectiveDate?: string;
  articles?: string[];
};

export type ReviewNote = { kind: string; detail: string };

export type PostMeta = {
  title: string;
  description: string;
  category: string;
  tags: string[];
  /** 공개 시각 (ISO, 한국 시간 회차 예: 2026-12-05T08:00:00+09:00). 이 시각 전에는 화면에 나오지 않는다 */
  publishAt: string;
  updatedAt: string;
  thumbnail: string | null;
  thumbnailAlt: string | null;
  images: PostImage[];
  /** 초안을 쓴 AI 모델 (예: nvidia/nemotron-3-ultra-550b-a55b, gpt-5-mini). 사람이 쓴 글은 null */
  aiModel: string | null;
  topicKey: string | null;
  /** 법령 원문을 확인한 날짜 (YYYY-MM-DD) */
  checkedDate: string | null;
  /** 적용 지역·범위 한 문장 */
  scope: string | null;
  sources: PostSource[];
  /** 운영자가 직접 검토해 content/drafts에서 옮긴 글이면 true */
  humanReviewed: boolean;
  /** 보류 초안의 사유 (content/drafts) */
  reviewNotes: ReviewNote[];
  /** 만든 회차 (예: 2026-12-05T08:00+09:00) */
  runKey: string | null;
};

export type PostFile = PostMeta & { slug: string; content: string };

const FRONTMATTER = /^﻿?---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());
const strOrNull = (v: unknown) => str(v) || null;
const isoOf = (v: unknown) => {
  if (v instanceof Date) return v.toISOString();
  const s = str(v);
  return s && !Number.isNaN(new Date(s).getTime()) ? s : "";
};
const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

/** 파일 내용 → 글. frontmatter가 없거나 필수 값(title, publishAt)이 없으면 오류 */
export function parsePostFile(slug: string, raw: string): PostFile {
  const m = raw.match(FRONTMATTER);
  if (!m) throw new Error(`${slug}: frontmatter(---)가 없습니다`);
  const data = (parse(m[1]) ?? {}) as Record<string, unknown>;
  const title = str(data.title);
  const publishAt = isoOf(data.publishAt);
  if (!title) throw new Error(`${slug}: title이 없습니다`);
  if (!publishAt) throw new Error(`${slug}: publishAt이 없거나 날짜 형식이 아닙니다`);
  return {
    slug: slug.normalize("NFC"),
    title,
    description: str(data.description),
    category: str(data.category),
    tags: arr<unknown>(data.tags).map(str).filter(Boolean),
    publishAt,
    updatedAt: isoOf(data.updatedAt) || publishAt,
    thumbnail: strOrNull(data.thumbnail),
    thumbnailAlt: strOrNull(data.thumbnailAlt),
    images: arr<PostImage>(data.images),
    aiModel: strOrNull(data.aiModel),
    topicKey: strOrNull(data.topicKey),
    checkedDate: strOrNull(data.checkedDate instanceof Date ? data.checkedDate.toISOString().slice(0, 10) : data.checkedDate),
    scope: strOrNull(data.scope),
    sources: arr<PostSource>(data.sources),
    humanReviewed: data.humanReviewed === true,
    reviewNotes: arr<ReviewNote>(data.reviewNotes),
    runKey: strOrNull(data.runKey),
    content: m[2].trim(),
  };
}

/** 글 → 파일 내용 (발행 스크립트가 쓴다) */
export function serializePostFile(post: PostFile): string {
  const { slug, content, ...meta } = post; // eslint-disable-line @typescript-eslint/no-unused-vars
  const ordered: Record<string, unknown> = {
    title: meta.title,
    description: meta.description,
    category: meta.category,
    tags: meta.tags,
    publishAt: meta.publishAt,
    updatedAt: meta.updatedAt,
    thumbnail: meta.thumbnail,
    thumbnailAlt: meta.thumbnailAlt,
    images: meta.images,
    aiModel: meta.aiModel,
    topicKey: meta.topicKey,
    checkedDate: meta.checkedDate,
    scope: meta.scope,
    sources: meta.sources,
    runKey: meta.runKey,
    ...(meta.humanReviewed ? { humanReviewed: true } : {}),
    ...(meta.reviewNotes.length ? { reviewNotes: meta.reviewNotes } : {}),
  };
  // 날짜 문자열이 YAML 날짜로 바뀌지 않도록 모두 따옴표로 감싼다
  const yaml = stringify(ordered, { lineWidth: 0, defaultStringType: "QUOTE_DOUBLE", defaultKeyType: "PLAIN" });
  return `---\n${yaml}---\n\n${content.trim()}\n`;
}

/** 공개 여부: publishAt이 지났는가 */
export function isPublic(post: Pick<PostMeta, "publishAt">, now: number): boolean {
  return new Date(post.publishAt).getTime() <= now;
}
