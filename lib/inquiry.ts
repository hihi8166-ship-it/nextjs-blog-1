// 문의 입력 검증과 반복 전송 제한 (순수 함수 — 테스트 가능)

export type InquiryInput = { title: string; content: string; contact: string };
export type InquiryCheck = { ok: true; value: InquiryInput } | { ok: false; error: string; silent?: boolean };

export const LIMITS = { title: 100, content: 3000, contact: 100 } as const;
/** 화면을 연 뒤 이 시간 안에 제출하면 자동 입력(봇)으로 본다 */
export const MIN_FILL_MS = 3000;

/** 폼 값 검증. silent=true면 봇으로 보고 성공한 것처럼 응답한다 (honeypot) */
export function checkInquiry(form: { get(name: string): unknown }, now: number = Date.now()): InquiryCheck {
  if (String(form.get("website") ?? "") !== "") return { ok: false, error: "", silent: true };
  const openedAt = Number(form.get("opened_at"));
  if (!openedAt || now - openedAt < MIN_FILL_MS) return { ok: false, error: "잠시 후 다시 시도해 주세요." };

  const title = String(form.get("title") ?? "").replace(/\s+/g, " ").trim();
  const content = String(form.get("content") ?? "").trim();
  const contact = String(form.get("contact") ?? "").replace(/\s+/g, " ").trim();
  if (!title) return { ok: false, error: "제목을 입력해 주세요." };
  if (!content) return { ok: false, error: "내용을 입력해 주세요." };
  if (title.length > LIMITS.title) return { ok: false, error: `제목은 ${LIMITS.title}자 이내로 입력해 주세요.` };
  if (content.length > LIMITS.content) return { ok: false, error: `내용은 ${LIMITS.content}자 이내로 입력해 주세요.` };
  if (contact.length > LIMITS.contact) return { ok: false, error: `연락처는 ${LIMITS.contact}자 이내로 입력해 주세요.` };
  if (form.get("consent") !== "on") return { ok: false, error: "개인정보 수집·이용에 동의해 주세요." };
  return { ok: true, value: { title, content, contact } };
}

/**
 * 같은 접속지의 짧은 시간 반복 전송 제한 (서버 메모리 기준).
 * 서버 인스턴스가 여러 개거나 다시 시작되면 기록이 초기화되지만, 단순 반복 전송을 막기에는 충분하다.
 */
export function createRateLimiter({ windowMs, max }: { windowMs: number; max: number }) {
  const hits = new Map<string, number[]>();
  return {
    /** 허용되면 true를 돌려주고 기록한다 */
    take(key: string, now: number = Date.now()): boolean {
      if (!key) return true;
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (recent.length >= max) {
        hits.set(key, recent);
        return false;
      }
      recent.push(now);
      hits.set(key, recent);
      // 오래된 기록 정리 (메모리가 계속 늘지 않게)
      if (hits.size > 5000) for (const [k, v] of hits) if (v.every((t) => now - t >= windowMs)) hits.delete(k);
      return true;
    },
  };
}
