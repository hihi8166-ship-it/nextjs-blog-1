import type { Metadata } from "next";
import InquiryForm from "@/components/InquiryForm";
import { DEFAULT_OG_IMAGE, RSS_ALTERNATE, SITE_LOCALE, SITE_NAME } from "@/lib/site";

const description = "농어촌민박 신고, 농막·농촌체류형 쉼터 설치 상담 문의를 남겨 주세요. 확인 후 연락드립니다.";

export const metadata: Metadata = {
  title: "문의 남기기",
  description,
  alternates: { canonical: "/contact", types: RSS_ALTERNATE },
  openGraph: {
    type: "website",
    url: "/contact",
    siteName: SITE_NAME,
    locale: SITE_LOCALE,
    title: `문의 남기기 | ${SITE_NAME}`,
    description,
    images: [DEFAULT_OG_IMAGE],
  },
};

export default function ContactPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <InquiryForm />
    </main>
  );
}
