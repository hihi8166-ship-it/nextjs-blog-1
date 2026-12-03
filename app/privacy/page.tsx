import type { Metadata } from "next";
import { CONTACT_PHONE, CONTACT_PHONE_HREF, OPERATOR_NAME, SITE_NAME, SITE_URL } from "@/lib/site";

/** 시행일 = 사이트 공개일 (저장소 공개·첫 배포일) */
const EFFECTIVE_DATE = "2026년 12월 3일";
const description = `${SITE_NAME}(${OPERATOR_NAME})의 개인정보 수집·이용, 보관 기간, 광고 쿠키 사용에 관한 안내입니다.`;

export const metadata: Metadata = {
  title: "개인정보처리방침",
  description,
  alternates: { canonical: "/privacy" },
};

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-8 text-lg font-bold text-stone-900">{children}</h2>;
}

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 text-[15px] leading-7 text-stone-700 sm:py-12">
      <h1 className="text-2xl font-extrabold text-stone-900">개인정보처리방침</h1>
      <p className="mt-3">
        {OPERATOR_NAME}(이하 &lsquo;운영자&rsquo;)는 {SITE_NAME}({SITE_URL.replace(/^https?:\/\//, "")}) 이용자의 개인정보를
        「개인정보 보호법」에 따라 처리하며, 다음과 같이 처리방침을 공개합니다.
      </p>

      <H2>1. 수집하는 개인정보와 이용 목적</H2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>
          <strong>문의 남기기</strong>: 문의 제목, 문의 내용, 연락처(선택). 문의 확인과 답변 연락에만 이용합니다.
        </li>
        <li>
          <strong>저장 방식</strong>: 문의 내용은 <strong>사이트(서버·데이터베이스)에 저장하지 않고</strong> 운영자의 메일로만
          전달됩니다. 같은 곳에서 짧은 시간에 반복 전송하는 것을 막기 위해 접속 IP를 되돌릴 수 없게 변환한 값을 서버 메모리에 잠시
          두며, 이 값은 저장하지 않고 서버가 다시 시작되면 사라집니다.
        </li>
        <li>
          <strong>방문 통계</strong>: Vercel Web Analytics로 페이지별 방문 수를 쿠키 없이 익명으로 집계합니다. 개인을 식별하지 않습니다.
        </li>
      </ul>

      <H2>2. 보유 기간과 파기</H2>
      <p className="mt-2">
        문의 메일은 <strong>접수일로부터 3년</strong> 동안 보관한 뒤 지체 없이 삭제합니다. 이용자가 삭제를 요청하면 그 전에라도 바로
        삭제합니다. 전자 파일은 복구할 수 없는 방법으로 삭제합니다.
      </p>

      <H2>3. 제3자 제공</H2>
      <p className="mt-2">운영자는 이용자의 개인정보를 제3자에게 제공하지 않습니다. 법령에 따른 요청이 있는 경우는 예외로 합니다.</p>

      <H2>4. 처리 위탁과 국외 이전</H2>
      <p className="mt-2">사이트 운영을 위해 아래 업체에 처리를 맡기며, 해당 업체의 서버는 국외에 있을 수 있습니다.</p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>Vercel Inc. — 웹사이트 호스팅(문의 전송 처리), 익명 방문 통계</li>
        <li>Resend — 문의 내용을 운영자 메일로 전달</li>
      </ul>

      <H2>5. 광고와 쿠키</H2>
      <p className="mt-2">
        이 사이트는 Google AdSense 광고를 게재합니다. Google을 비롯한 제3자 광고 사업자는 쿠키를 사용해 이용자가 이 사이트와 다른
        사이트를 방문한 기록을 바탕으로 광고를 보여 줄 수 있습니다.
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>
          Google의 광고 쿠키 사용 방식:{" "}
          <a href="https://policies.google.com/technologies/ads?hl=ko" target="_blank" rel="noopener" className="text-emerald-800 underline">
            Google 광고 정책
          </a>
        </li>
        <li>
          맞춤 광고 끄기:{" "}
          <a href="https://myadcenter.google.com/?hl=ko" target="_blank" rel="noopener" className="text-emerald-800 underline">
            Google 내 광고 센터
          </a>
          에서 설정하거나, 브라우저 설정에서 쿠키 저장을 거부할 수 있습니다.
        </li>
      </ul>

      <H2>6. 이용자의 권리</H2>
      <p className="mt-2">
        이용자는 언제든지 자신의 문의 내용과 연락처의 열람·정정·삭제·처리 정지를 요청할 수 있으며, 운영자는 지체 없이 조치합니다.
      </p>

      <H2>7. 개인정보 보호책임자</H2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>책임자: {OPERATOR_NAME} 대표</li>
        <li>
          연락처:{" "}
          <a href={CONTACT_PHONE_HREF} className="text-emerald-800 underline">
            {CONTACT_PHONE}
          </a>
        </li>
      </ul>
      <p className="mt-2 text-sm text-stone-500">
        개인정보 침해 신고·상담: 개인정보침해신고센터(국번 없이 118, privacy.kisa.or.kr), 개인정보분쟁조정위원회(1833-6972, www.kopico.go.kr)
      </p>

      <H2>8. 시행일</H2>
      <p className="mt-2">이 처리방침은 {EFFECTIVE_DATE}부터 적용합니다.</p>
    </main>
  );
}
