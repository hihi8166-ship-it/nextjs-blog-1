/**
 * 한글을 허용하는 slug 생성.
 * "관광농원 허가, 절차 총정리!" → "관광농원-허가-절차-총정리"
 * "농지전용·산지전용 차이" → "농지전용-산지전용-차이" (구분 기호는 단어가 붙지 않도록 하이픈으로)
 */
export function slugify(input: string): string {
  return input
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/[^0-9a-z가-힣ㄱ-ㅎㅏ-ㅣ]+/g, "-")
    .replace(/-{2,}/g, "-")
    .slice(0, 80)
    .replace(/^-+|-+$/g, "");
}

/** 라우트 params로 들어온 slug를 정규화 (인코딩된 경우 디코딩) */
export function normalizeSlug(raw: string): string {
  let value = raw;
  try {
    value = decodeURIComponent(raw);
  } catch {
    // 잘못된 % 인코딩은 원문 유지
  }
  return value.normalize("NFC");
}
