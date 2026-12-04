"use client";

import { useActionState, useState } from "react";
import { submitInquiry } from "@/app/inquiry-actions";
import { LIMITS } from "@/lib/inquiry";

/** "문의글 남기기" (/contact 페이지) */
export default function InquiryForm() {
  const [state, action, pending] = useActionState(submitInquiry, undefined);
  // 입력을 처음 시작한 시각 (스팸 방지: 너무 빨리 제출하면 거절)
  const [startedAt, setStartedAt] = useState(0);

  return (
    <section aria-labelledby="inquiry-heading" className="grid gap-6 rounded-sm bg-clay-soft p-5 ring-1 ring-line sm:p-8 md:grid-cols-5">
      <div className="md:col-span-2">
        {/* 문의 페이지의 유일한 h1 */}
        <h1 id="inquiry-heading" className="font-serif text-2xl font-bold text-ink sm:text-3xl">
          문의글 남기기
        </h1>
        <p className="mt-2 text-ink-soft">
          농어촌민박 신고, 농막·농촌체류형 쉼터 설치가 궁금하시면 남겨 주세요. 확인 후 연락드립니다.
        </p>
        <p className="mt-5 text-sm text-ink-soft">남겨 주신 내용은 메일로만 전달되며 사이트에 저장되지 않습니다.</p>
      </div>

      {state?.ok ? (
        <div role="status" className="flex flex-col items-center justify-center rounded-sm bg-white p-8 text-center md:col-span-3">
          <p className="text-lg font-bold text-clay-dark">문의가 접수되었습니다.</p>
          <p className="mt-2 text-ink-soft">내용을 확인한 뒤 남겨 주신 연락처로 연락드리겠습니다.</p>
        </div>
      ) : (
        <form
          action={action}
          onFocus={() => setStartedAt((t) => t || Date.now())}
          className="flex flex-col gap-3 md:col-span-3"
        >
          <input type="hidden" name="opened_at" value={startedAt} />
          {/* 스팸 방지용 (사람에게는 보이지 않음) */}
          <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
            <label>
              웹사이트
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <label className="field">
            제목
            <input name="title" required maxLength={LIMITS.title} placeholder="예: ○○군 주택으로 농어촌민박 신고 가능한지 문의" className="input" />
          </label>
          <label className="field">
            내용
            <textarea name="content" required maxLength={LIMITS.content} rows={5} placeholder="지역, 주택 연면적, 농지 여부, 계획하시는 시설 등을 적어 주시면 더 정확히 안내드릴 수 있어요." className="input resize-y" />
          </label>
          <label className="field">
            <span>
              회신받을 연락처 <small className="text-ink-soft">(선택, 전화번호 또는 이메일)</small>
            </span>
            <input name="contact" maxLength={LIMITS.contact} autoComplete="tel" placeholder="010-0000-0000" className="input" />
          </label>
          <label className="flex items-start gap-2 text-sm text-ink-soft">
            <input type="checkbox" name="consent" required className="mt-1 size-4 accent-clay" />
            <span>
              문의 답변을 위해 입력하신 내용과 연락처를 수집·이용하는 데 동의합니다. 사이트에 저장하지 않고 운영자 메일로만 받으며, 메일은
              접수일로부터 3년 보관 후 삭제합니다.{" "}
              <a href="/privacy" target="_blank" className="underline">개인정보처리방침</a>
            </span>
          </label>
          {state?.error && (
            <p role="alert" className="text-sm text-red-600">
              {state.error}
            </p>
          )}
          <button type="submit" disabled={pending} className="btn-primary self-start">
            {pending ? "보내는 중…" : "문의 보내기"}
          </button>
        </form>
      )}
    </section>
  );
}
