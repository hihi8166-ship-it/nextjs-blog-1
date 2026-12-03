// 발행 회차(slot): 한국 시간 매일 00:00 · 08:00 · 16:00
// - 글은 회차보다 먼저 만들어 publishAt = 회차 시각으로 저장한다.
// - 공개는 사이트가 publishAt으로 시각에 맞춰 처리하므로 GitHub 실행 지연과 무관하다.

import { SLOT_TIMES_KST, kstDate, kstDayStart, kstToDate } from "../../lib/kst.ts";

export { SLOT_TIMES_KST, kstDate };
export const MAX_POSTS_PER_DAY = SLOT_TIMES_KST.length;

function slotOf(ymd, time) {
  const at = kstToDate(ymd, time);
  return { key: `${ymd}T${time}+09:00`, date: ymd, time, at };
}

/** now 시점에 이미 지난 가장 최근 회차 */
export function currentSlot(now = new Date()) {
  const today = kstDate(now);
  const yesterday = kstDate(new Date(kstDayStart(today).getTime() - 86_400_000));
  const candidates = [...SLOT_TIMES_KST.map((t) => slotOf(yesterday, t)), ...SLOT_TIMES_KST.map((t) => slotOf(today, t))];
  return candidates.filter((s) => s.at <= now).at(-1);
}

/** 미리 만들어 둘 글 수 (회차 3개 = 1일치). 생성이 실패해도 다음 생성 실행(4시간 뒤)이 다시 채운다. */
export const DRAFTS_AHEAD = 3;

/**
 * 초안을 만들 회차: now + leadMinutes 이후의 다가오는 회차 count개.
 * 매일 생성 작업이 소비된 회차만큼 새로 채우고, 실패·누락분은 다음 실행이 다시 채운다.
 */
export function upcomingSlots(now = new Date(), leadMinutes = 60, count = DRAFTS_AHEAD) {
  const today = kstDate(now);
  const earliest = new Date(now.getTime() + leadMinutes * 60_000);
  const slots = [];
  for (let day = 0; slots.length < count && day < 7; day++) {
    const ymd = kstDate(new Date(kstDayStart(today).getTime() + day * 86_400_000));
    for (const t of SLOT_TIMES_KST) {
      const s = slotOf(ymd, t);
      if (s.at >= earliest && slots.length < count) slots.push(s);
    }
  }
  return slots;
}

export function slotFromKey(key) {
  const m = key.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})\+09:00$/);
  return m ? slotOf(m[1], m[2]) : null;
}
