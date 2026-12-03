/** 구조화 데이터 삽입. `<` 를 이스케이프해 XSS를 막는다 (Next.js JSON-LD 가이드 권장 방식) */
export default function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
