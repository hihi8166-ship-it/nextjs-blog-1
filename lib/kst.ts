// 한국 시간(Asia/Seoul) 표시·계산. DB에는 항상 UTC(timestamptz ISO)로 저장한다.
// 발행 스크립트(scripts/auto-post)도 import하므로 Node 타입 제거로 실행 가능한 문법만 쓴다.

export const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
/** 발행 시각 (한국 시간) */
export const SLOT_TIMES_KST = ["00:00", "08:00", "16:00"] as const;

const pad = (n: number) => String(n).padStart(2, "0");
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** UTC Date → 한국 시각의 각 부분 */
export function kstParts(date: Date) {
  const k = new Date(date.getTime() + KST_OFFSET_MS);
  return { y: k.getUTCFullYear(), m: k.getUTCMonth() + 1, d: k.getUTCDate(), hh: k.getUTCHours(), mm: k.getUTCMinutes(), wd: k.getUTCDay() };
}

/** 한국 날짜 YYYY-MM-DD */
export function kstDate(date: Date = new Date()): string {
  const p = kstParts(date);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}

/** 한국 날짜(YYYY-MM-DD) 0시의 UTC 시각 */
export function kstDayStart(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) - KST_OFFSET_MS);
}

/** 한국 날짜 + 시각(HH:MM) → UTC Date */
export function kstToDate(ymd: string, hhmm: string): Date {
  const [h, mi] = hhmm.split(":").map(Number);
  return new Date(kstDayStart(ymd).getTime() + (h * 60 + mi) * 60_000);
}

/** <input type="datetime-local"> 값(한국 시간) ↔ ISO */
export function kstInputValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const p = kstParts(new Date(iso));
  return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.hh)}:${pad(p.mm)}`;
}
export function parseKstInput(value: string): Date | null {
  const m = value.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/);
  return m ? kstToDate(m[1], m[2]) : null;
}

/**
 * 발행 시각 표시. 자정(00:00)은 날짜가 헷갈리지 않게 "전날 밤 자정"을 함께 쓴다.
 *   2026-12-03 08:00 → "12월 3일(목) 오전 8:00"
 *   2026-12-03 00:00 → "12월 3일(목) 0:00 (12월 2일 밤 자정)"
 */
export function formatKst(iso: string | null | undefined, { year = false }: { year?: boolean } = {}): string {
  if (!iso) return "-";
  const date = new Date(iso);
  const p = kstParts(date);
  const day = `${year ? `${p.y}년 ` : ""}${p.m}월 ${p.d}일(${WEEKDAYS[p.wd]})`;
  if (p.hh === 0 && p.mm === 0) {
    const prev = kstParts(new Date(date.getTime() - 60_000));
    return `${day} 0:00 (${prev.m}월 ${prev.d}일 밤 자정)`;
  }
  const ampm = p.hh < 12 ? "오전" : "오후";
  const h12 = p.hh % 12 === 0 ? 12 : p.hh % 12;
  return `${day} ${ampm} ${h12}:${pad(p.mm)}`;
}

/** 지금 이후 가장 가까운 발행 시각 */
export function nextSlotAt(now: Date = new Date()): Date {
  const today = kstDate(now);
  for (const offset of [0, 1]) {
    const ymd = kstDate(new Date(kstDayStart(today).getTime() + offset * 86_400_000));
    for (const t of SLOT_TIMES_KST) {
      const at = kstToDate(ymd, t);
      if (at > now) return at;
    }
  }
  throw new Error("unreachable");
}
