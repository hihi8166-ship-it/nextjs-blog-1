"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { checkInquiry, createRateLimiter } from "@/lib/inquiry";
import { SITE_NAME } from "@/lib/site";

export type InquiryState = { ok?: boolean; error?: string } | undefined;

// 같은 접속지에서 10분에 3건까지 (서버 메모리 기준)
const limiter = createRateLimiter({ windowMs: 10 * 60_000, max: 3 });

/**
 * 문의 남기기 제출: 운영자 메일로 바로 보낸다. 사이트·저장소·DB에는 저장하지 않는다.
 * 메일 발송에 실패하면 문의가 남지 않으므로 방문자에게 전화 연락을 안내한다.
 */
export async function submitInquiry(_prev: InquiryState, formData: FormData): Promise<InquiryState> {
  const check = checkInquiry(formData);
  if (!check.ok) return check.silent ? { ok: true } : { error: check.error };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "";
  // 원래 IP는 쓰지 않고 되돌릴 수 없는 값으로만 메모리에 잠시 둔다
  const ipKey = ip ? createHash("sha256").update(ip).digest("hex").slice(0, 32) : "";
  if (!limiter.take(ipKey)) return { error: "짧은 시간에 너무 많이 보내셨어요. 잠시 후 다시 시도해 주세요." };

  if (!(await sendInquiryMail(check.value))) {
    return { error: "문의를 보내지 못했습니다. 잠시 후 다시 시도하거나 전화로 연락해 주세요." };
  }
  return { ok: true };
}

/** Resend로 운영자에게 메일 발송. 설정이 없거나 실패하면 false */
async function sendInquiryMail({ title, content, contact }: { title: string; content: string; contact: string }) {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.INQUIRY_TO_EMAIL;
  if (!apiKey || !to) {
    console.warn("[inquiry] RESEND_API_KEY 또는 INQUIRY_TO_EMAIL이 없어 메일을 보내지 못했습니다.");
    return false;
  }
  const from = process.env.INQUIRY_FROM_EMAIL || `${SITE_NAME} 문의 <onboarding@resend.dev>`;
  const replyTo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) ? contact : undefined;
  const sentAt = new Intl.DateTimeFormat("ko-KR", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Seoul" }).format(new Date());
  const text = [
    `${SITE_NAME}에 새 문의가 접수되었습니다.`,
    "",
    `제목: ${title}`,
    `회신 연락처: ${contact || "(입력 안 함)"}`,
    `접수 시각: ${sentAt}`,
    "",
    "──────── 내용 ────────",
    content,
    "",
    "────────────────────",
    "이 문의는 사이트에 저장되지 않고 이 메일로만 전달됩니다. 개인정보처리방침에 따라 접수일로부터 3년 보관 후 삭제해 주세요.",
  ].join("\n");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        subject: `[${SITE_NAME} 문의] ${title}`.slice(0, 150),
        text,
        ...(replyTo ? { reply_to: replyTo } : {}),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) console.error("[inquiry] 메일 발송 실패", res.status, (await res.text()).slice(0, 300));
    return res.ok;
  } catch (e) {
    console.error("[inquiry] 메일 발송 오류", e);
    return false;
  }
}
