import { ADSENSE_PUBLISHER_ID } from "@/lib/site";

// 승인된 광고 판매자 목록 (IAB ads.txt). f08c47fec0942fa0은 Google의 고정 인증 기관 ID.
// 요청 정보를 쓰지 않으므로 빌드 때 정적으로 만들어진다.
// 게시자 ID가 없으면 빈 목록 (광고 판매자 없음)
export function GET() {
  const body = ADSENSE_PUBLISHER_ID ? `google.com, ${ADSENSE_PUBLISHER_ID}, DIRECT, f08c47fec0942fa0\n` : "";
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
