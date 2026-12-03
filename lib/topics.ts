// 주제 카탈로그 (발행 스크립트가 쓴다)
// 농어촌민박·농막·농촌체류형 쉼터를 준비하는 사람이 실제로 검색할 질문을 유형(facet)별로 정리했다.
//  laws : 근거로 확인할 법령 key (scripts/auto-post/laws.mjs의 LAWS)
//  must : 근거 조문에 들어갈 단어 (하나 이상 들어 있는 조문만 근거 후보)
//  boost: 관련도 가산 단어
//  popular: 검색 수요 가중치(0~3). 많은 사람이 찾는 질문일수록 먼저 쓴다 (rankTopics)
//  sister: 관광농원·야영장·농지전용처럼 운영자의 다른 사이트 주제로 이어지는 질문이면, 그 사이트 글 제목에서 찾을 단어
//
// 근거 법령은 2026-12-03 국가법령정보센터 현행 원문으로 확인했다.
//  - 농어촌정비법 제2조(농어촌민박사업 정의), 제86조~제86조의4(신고·준수사항·표시·불법카메라), 제89조(사업장 폐쇄 등), 제130조·제132조
//  - 농어촌정비법 시행규칙 제49조(신고 서류), 제49조의2(서비스·안전기준, 교육 매년 3시간)
//  - 농지법 시행령 제2조(농지의 범위: 농막, 화장실·주차장·농촌체류형 쉼터), 제29조(농업진흥구역 행위)
//  - 농지법 시행규칙 제3조의2(농막: 연면적 20㎡ 이하, 주거 목적 금지), 제3조의4 제3호(농촌체류형 쉼터: 연면적 33㎡ 이하 등, 2026. 9. 22. 신설)
//  - 건축법 제20조, 같은 법 시행령 제15조(가설건축물 축조신고·존치기간)
//  - 소득세법 시행령 제9조(농어가부업소득, 농어촌민박 포함, 연 3천만원 이하)

export type Topic = {
  key: string;
  subject: "농어촌민박" | "농막" | "농촌체류형 쉼터" | "농지" | "공통";
  facet: keyof typeof FACETS;
  category: string;
  question: string;
  laws: string[];
  must: string[];
  boost: string[];
  sister?: string[];
  popular?: number;
};

export const FACETS = {
  site: "입지·대상 요건",
  procedure: "신청·신고 절차",
  documents: "필요 서류",
  law: "관계 법령",
  cost: "비용·세금",
  period: "처리 기간",
  rejection: "위반·처분 사유",
  local: "지자체별 확인 사항",
  operation: "운영 규정",
  inquiry: "문의 준비",
  lawsummary: "관련 법령 정리",
} as const;

const RURAL = ["rural", "ruralRule"];
const FARMLAND = ["farmland", "farmlandDecree", "farmlandRule"];
const BUILDING = ["building", "buildingDecree"];

export const TOPICS: Topic[] = [
  // ── 농어촌민박: 신고 ─────────────────────────────────
  { key: "minbak-who-can-report", subject: "농어촌민박", facet: "site", category: "농어촌민박-신고",
    question: "농어촌민박 신고는 누가 할 수 있나요? 거주 기간과 주택 소유 요건",
    laws: RURAL, must: ["농어촌민박"], boost: ["주민", "거주", "소유", "단독주택", "6개월"], popular: 2 },
  { key: "minbak-rented-house", subject: "농어촌민박", facet: "site", category: "농어촌민박-신고",
    question: "빌린 주택(임차)으로도 농어촌민박을 신고할 수 있나요?",
    laws: RURAL, must: ["농어촌민박"], boost: ["임차", "3년 이상", "2년 이상", "소유"] },
  { key: "minbak-procedure", subject: "농어촌민박", facet: "procedure", category: "농어촌민박-신고",
    question: "농어촌민박사업자 신고는 어떤 순서로 진행되나요? 신고확인증까지",
    laws: RURAL, must: ["농어촌민박"], boost: ["신고확인증", "신고서", "시장ㆍ군수ㆍ구청장", "제출"], popular: 1 },
  { key: "minbak-report-documents", subject: "농어촌민박", facet: "documents", category: "농어촌민박-신고",
    question: "농어촌민박 신고에 필요한 서류는 무엇인가요? 신고서와 첨부 서류",
    laws: RURAL, must: ["농어촌민박"], boost: ["신고서", "첨부", "서류", "수질검사성적서", "임대차계약서"], popular: 1 },
  { key: "minbak-report-period", subject: "농어촌민박", facet: "period", category: "농어촌민박-신고",
    question: "농어촌민박 신고 후 수리 통지는 며칠 안에 받나요? 기간이 지나면 어떻게 되나요",
    laws: RURAL, must: ["농어촌민박"], boost: ["10일", "통지", "수리", "처리기간"] },
  { key: "minbak-local-checklist", subject: "농어촌민박", facet: "local", category: "사례-faq",
    question: "농어촌민박 신고 전에 시·군·구청에 확인해야 할 사항",
    laws: [...RURAL, ...BUILDING], must: ["농어촌민박"], boost: ["시장ㆍ군수ㆍ구청장", "농어촌지역", "준농어촌지역", "단독주택"] },
  { key: "minbak-inquiry-prep", subject: "농어촌민박", facet: "inquiry", category: "사례-faq",
    question: "농어촌민박 상담 전에 준비할 자료와 물어볼 질문",
    laws: RURAL, must: ["농어촌민박"], boost: ["건축물대장", "주민등록", "신고서", "단독주택"] },

  // ── 농어촌민박: 시설·안전 ───────────────────────────
  { key: "minbak-house-size", subject: "농어촌민박", facet: "site", category: "농어촌민박-시설기준",
    question: "농어촌민박은 어떤 주택에서 할 수 있나요? 단독주택·다가구주택과 규모 기준",
    laws: [...RURAL, ...BUILDING], must: ["농어촌민박", "단독주택"], boost: ["연면적", "제곱미터", "다가구주택", "단독주택"] },
  { key: "minbak-safety-standard", subject: "농어촌민박", facet: "law", category: "농어촌민박-시설기준",
    question: "농어촌민박 서비스·안전기준은 어디에 정해져 있고 무엇을 지켜야 하나요?",
    laws: RURAL, must: ["농어촌민박"], boost: ["서비스ㆍ안전기준", "안전", "소방", "별표"] },
  { key: "minbak-safety-inspection", subject: "농어촌민박", facet: "operation", category: "건축-소방-위생",
    question: "농어촌민박 전기·가스 안전점검은 매년 받아야 하나요?",
    laws: RURAL, must: ["농어촌민박"], boost: ["안전점검", "전기사업법", "액화석유가스", "확인서"] },
  { key: "minbak-breakfast-water", subject: "농어촌민박", facet: "operation", category: "건축-소방-위생",
    question: "농어촌민박에서 조식을 줄 수 있나요? 요금과 먹는물 수질검사",
    laws: RURAL, must: ["농어촌민박", "조식"], boost: ["조식", "먹는물", "수질검사", "지하수"] },

  // ── 농어촌민박: 운영·변경 ───────────────────────────
  { key: "minbak-obligations", subject: "농어촌민박", facet: "operation", category: "농어촌민박-운영",
    question: "농어촌민박사업자가 지켜야 할 준수사항 정리 (게시·요금표·표시)",
    laws: RURAL, must: ["농어촌민박"], boost: ["준수", "요금표", "게시", "표시"] },
  { key: "minbak-education", subject: "농어촌민박", facet: "operation", category: "농어촌민박-운영",
    question: "농어촌민박사업자 교육은 언제, 몇 시간 받아야 하나요?",
    laws: RURAL, must: ["농어촌민박", "교육"], boost: ["교육", "3시간", "소방ㆍ안전", "수료증"] },
  { key: "minbak-sign", subject: "농어촌민박", facet: "operation", category: "농어촌민박-운영",
    question: "농어촌민박 표시는 어디에 해야 하나요? 표시 제한과 함께",
    laws: RURAL, must: ["농어촌민박"], boost: ["표시", "출입문", "홈페이지", "제한"] },
  { key: "minbak-change-report", subject: "농어촌민박", facet: "procedure", category: "농어촌민박-운영",
    question: "농어촌민박 신고 내용이 바뀌면 변경신고를 해야 하나요?",
    laws: RURAL, must: ["농어촌민박"], boost: ["변경신고", "변경", "서류"] },
  { key: "minbak-closure", subject: "농어촌민박", facet: "procedure", category: "농어촌민박-운영",
    question: "농어촌민박을 그만둘 때 폐업신고와 직권말소",
    laws: RURAL, must: ["농어촌민박"], boost: ["폐업", "직권", "말소", "세무서"] },
  { key: "minbak-succession", subject: "농어촌민박", facet: "law", category: "농어촌민박-운영",
    question: "농어촌민박 주택을 상속받거나 넘겨받으면 행정처분도 이어지나요?",
    laws: RURAL, must: ["농어촌민박", "승계"], boost: ["상속", "승계", "양수", "행정제재처분"] },

  // ── 농어촌민박: 위반·처분 ───────────────────────────
  { key: "minbak-sanctions", subject: "농어촌민박", facet: "rejection", category: "사례-faq",
    question: "농어촌민박 사업장 폐쇄·영업정지는 어떤 경우에 받나요?",
    laws: RURAL, must: ["농어촌민박", "폐쇄"], boost: ["폐쇄", "정지", "처분", "청문"] },
  { key: "minbak-penalties", subject: "농어촌민박", facet: "rejection", category: "사례-faq",
    question: "신고 없이 민박을 운영하면 어떤 벌칙·과태료를 받나요?",
    laws: RURAL, must: ["농어촌민박"], boost: ["벌칙", "과태료", "징역", "벌금"] },
  { key: "minbak-camera", subject: "농어촌민박", facet: "rejection", category: "사례-faq",
    question: "농어촌민박의 불법카메라 설치 금지 규정과 처분",
    laws: RURAL, must: ["농어촌민박", "카메라"], boost: ["카메라", "촬영", "폐쇄"] },
  { key: "minbak-inspection", subject: "농어촌민박", facet: "operation", category: "농어촌민박-운영",
    question: "시·군·구청이 농어촌민박을 점검(출입·검사)할 수 있나요?",
    laws: RURAL, must: ["농어촌민박", "검사"], boost: ["지도", "감독", "출입", "검사", "보고"] },

  // ── 농어촌민박: 법령·세금 ───────────────────────────
  { key: "minbak-vs-lodging", subject: "농어촌민박", facet: "law", category: "법령-정리",
    question: "농어촌민박과 숙박업은 무엇이 다른가요? 적용 법률 비교",
    laws: [...RURAL, "hygiene"], must: ["농어촌민박", "숙박업"], boost: ["숙박업", "정의", "신고"],
    sister: ["관광농원", "숙박"], popular: 2 },
  { key: "minbak-income-tax", subject: "농어촌민박", facet: "cost", category: "세금-기초",
    question: "농어촌민박 소득은 세금이 없나요? 농어가부업소득 비과세 기준",
    laws: ["incomeTaxDecree", ...RURAL], must: ["민박"], boost: ["농어가부업소득", "3천만원", "농어촌민박사업"], popular: 2 },
  { key: "minbak-laws-overview", subject: "농어촌민박", facet: "lawsummary", category: "법령-정리",
    question: "농어촌민박 관련 법령 정리: 농어촌정비법과 시행규칙 주요 조문",
    laws: RURAL, must: ["농어촌민박"], boost: ["신고", "준수", "폐쇄", "정의"] },

  // ── 농막 ─────────────────────────────────────────
  { key: "nongmak-standard", subject: "농막", facet: "site", category: "농막-설치",
    question: "농막 설치 기준: 연면적과 용도, 주거 사용 금지",
    laws: [...FARMLAND, ...BUILDING], must: ["농막"], boost: ["연면적", "주거", "임시창고", "20제곱미터"], popular: 3 },
  { key: "nongmak-build-report", subject: "농막", facet: "procedure", category: "농막-설치",
    question: "농막을 놓으려면 가설건축물 축조신고를 해야 하나요?",
    laws: [...FARMLAND, ...BUILDING], must: ["농막", "가설건축물"], boost: ["축조신고", "가설건축물", "존치기간"], popular: 2 },
  { key: "nongmak-farmland-register", subject: "농막", facet: "procedure", category: "농막-설치",
    question: "농막을 설치한 뒤 농지대장에 등재해야 하는 이유와 방법",
    laws: FARMLAND, must: ["농막", "농지대장"], boost: ["농지대장", "농지이용 정보", "변경신청"] },
  { key: "nongmak-prohibited-use", subject: "농막", facet: "rejection", category: "사례-faq",
    question: "농막에서 숙박하거나 사는 것은 왜 안 되나요? 흔한 위반 사례",
    laws: [...FARMLAND, ...BUILDING], must: ["농막"], boost: ["주거", "목적", "일시 휴식", "농작업"],
    sister: ["농지전용"], popular: 2 },
  { key: "nongmak-promotion-zone", subject: "농막", facet: "law", category: "농막-설치",
    question: "농업진흥구역 농지에도 농막을 설치할 수 있나요?",
    laws: FARMLAND, must: ["농업진흥구역", "농막"], boost: ["농업진흥구역", "행위", "농막"], popular: 1 },
  { key: "nongmak-toilet-parking", subject: "농막", facet: "site", category: "농막-설치",
    question: "농지에 화장실·주차장을 둘 수 있나요? 편의 시설 설치 기준",
    laws: FARMLAND, must: ["화장실", "주차장"], boost: ["10제곱미터", "25제곱미터", "1천제곱미터", "농로"], popular: 2 },
  { key: "nongmak-storage-facilities", subject: "농막", facet: "law", category: "농막-설치",
    question: "간이저온저장고·간이액비저장조도 농지에 설치할 수 있나요?",
    laws: FARMLAND, must: ["간이저온저장고", "간이액비저장조"], boost: ["33제곱미터", "200톤", "농지"] },
  { key: "temp-building-duration", subject: "공통", facet: "period", category: "건축-소방-위생",
    question: "가설건축물 존치기간은 얼마이고 연장은 어떻게 하나요? (농막·쉼터)",
    laws: [...BUILDING, ...FARMLAND], must: ["존치기간"], boost: ["연장", "존치기간", "가설건축물", "건축 조례"] },

  // ── 농촌체류형 쉼터 ───────────────────────────────
  { key: "shelter-requirements", subject: "농촌체류형 쉼터", facet: "site", category: "농촌체류형-쉼터",
    question: "농촌체류형 쉼터 설치 요건: 연면적·용도·필수 신고",
    laws: [...FARMLAND, ...BUILDING], must: ["농촌체류형 쉼터"], boost: ["33제곱미터", "연면적", "임시숙소", "축조신고"], popular: 3 },
  { key: "shelter-who", subject: "농촌체류형 쉼터", facet: "site", category: "농촌체류형-쉼터",
    question: "농촌체류형 쉼터는 누가 설치할 수 있나요? 농업인과 주말·체험영농",
    laws: FARMLAND, must: ["농촌체류형 쉼터", "주말ㆍ체험영농"], boost: ["농업인", "주말ㆍ체험영농", "세대원"], popular: 2 },
  { key: "shelter-location", subject: "농촌체류형 쉼터", facet: "site", category: "농촌체류형-쉼터",
    question: "농촌체류형 쉼터를 설치할 수 없는 땅: 방재지구·붕괴위험지역과 도로 요건",
    laws: FARMLAND, must: ["농촌체류형 쉼터"], boost: ["방재지구", "붕괴위험지역", "자연재해위험개선지구", "소방자동차", "도로"], popular: 1 },
  { key: "shelter-land-area", subject: "농촌체류형 쉼터", facet: "site", category: "농촌체류형-쉼터",
    question: "농촌체류형 쉼터 필지 면적 기준: 두 배 이상 규정과 데크·주차공간·정화조",
    laws: FARMLAND, must: ["농촌체류형 쉼터"], boost: ["두 배", "데크", "주차공간", "정화조", "필지"] },
  { key: "shelter-with-nongmak", subject: "농촌체류형 쉼터", facet: "law", category: "농촌체류형-쉼터",
    question: "한 필지에 농막과 농촌체류형 쉼터를 함께 둘 때 면적은 어떻게 계산하나요?",
    laws: FARMLAND, must: ["농촌체류형 쉼터", "농막"], boost: ["합산", "농막", "33제곱미터"], popular: 1 },
  { key: "shelter-fire-safety", subject: "농촌체류형 쉼터", facet: "law", category: "건축-소방-위생",
    question: "농촌체류형 쉼터에 필요한 소방시설과 안전 기준",
    laws: [...FARMLAND, "fireSafety"], must: ["농촌체류형 쉼터", "주택용소방시설"], boost: ["주택용소방시설", "소방", "소화기", "감지기"] },
  { key: "shelter-procedure", subject: "농촌체류형 쉼터", facet: "procedure", category: "농촌체류형-쉼터",
    question: "농촌체류형 쉼터 설치 절차: 축조신고부터 농지대장 등재까지",
    laws: [...FARMLAND, ...BUILDING], must: ["농촌체류형 쉼터", "가설건축물"], boost: ["축조신고", "농지대장", "농지이용 정보", "가설건축물"], popular: 2 },
  { key: "shelter-vs-nongmak", subject: "농촌체류형 쉼터", facet: "lawsummary", category: "법령-정리",
    question: "농막과 농촌체류형 쉼터의 차이: 용도·면적·요건 비교",
    laws: FARMLAND, must: ["농촌체류형 쉼터", "농막"], boost: ["임시창고", "임시숙소", "연면적", "주거"], popular: 3 },
  { key: "farmland-facilities-overview", subject: "공통", facet: "lawsummary", category: "법령-정리",
    question: "농지에 둘 수 있는 시설 정리: 농막·쉼터·화장실·주차장 관련 농지법령",
    laws: FARMLAND, must: ["농막", "농촌체류형 쉼터", "화장실"], boost: ["농지의 범위", "시설", "편의 시설"],
    sister: ["농지전용"] },
  // ── 많이 찾는 질문 (2026-12-03 추가, 검색 수요 기준) ────────────
  // 농막
  { key: "nongmak-electricity-water", subject: "농막", facet: "site", category: "농막-설치",
    question: "농막에 전기·수도·정화조를 놓아도 되나요? 설치 기준에서 확인할 점",
    laws: [...FARMLAND, ...BUILDING], must: ["농막"], boost: ["전기", "수도", "정화조", "데크", "주거"], popular: 3 },
  { key: "nongmak-container", subject: "농막", facet: "procedure", category: "농막-설치",
    question: "컨테이너 농막 설치 방법: 가설건축물 축조신고와 존치기간",
    laws: [...FARMLAND, ...BUILDING], must: ["농막", "컨테이너", "가설건축물"], boost: ["컨테이너", "축조신고", "존치기간", "임시창고"], popular: 3 },
  { key: "nongmak-deck-parking-area", subject: "농막", facet: "site", category: "농막-설치",
    question: "농막 데크·주차공간·정화조는 연면적에 포함되나요?",
    laws: FARMLAND, must: ["농막", "데크", "정화조"], boost: ["데크", "주차공간", "정화조", "연면적", "면적"], popular: 2 },
  { key: "nongmak-living-illegal", subject: "농막", facet: "rejection", category: "사례-faq",
    question: "농막에서 살면 불법인가요? 주거 사용 시 원상회복 명령과 이행강제금",
    laws: FARMLAND, must: ["농막", "원상회복", "이행강제금"], boost: ["주거", "원상회복", "이행강제금", "농막"], popular: 3 },
  { key: "nongmak-buy-farmland-first", subject: "농막", facet: "procedure", category: "농막-설치",
    question: "농막 두려고 농지 살 때 순서: 농지취득자격증명부터 축조신고까지",
    laws: [...FARMLAND, ...BUILDING], must: ["농지취득자격증명", "농막", "가설건축물"], boost: ["주말ㆍ체험영농", "농막", "축조신고", "농지대장"], popular: 2 },
  // 농촌체류형 쉼터
  { key: "shelter-sleep-overnight", subject: "농촌체류형 쉼터", facet: "operation", category: "농촌체류형-쉼터",
    question: "농촌체류형 쉼터에서 잠을 자도 되나요? 임시숙소 용도와 주거·숙박 영업의 차이",
    laws: [...FARMLAND, ...BUILDING, "hygiene"], must: ["농촌체류형 쉼터", "임시숙소", "숙박업"], boost: ["임시숙소", "주거", "숙박업", "숙박"], popular: 3 },
  { key: "shelter-duration-extension", subject: "농촌체류형 쉼터", facet: "period", category: "농촌체류형-쉼터",
    question: "농촌체류형 쉼터는 몇 년 둘 수 있나요? 존치기간과 연장 절차",
    laws: [...FARMLAND, ...BUILDING], must: ["존치기간"], boost: ["연장", "농촌체류형 쉼터", "3회", "가설건축물"], popular: 3 },
  { key: "shelter-promotion-zone", subject: "농촌체류형 쉼터", facet: "site", category: "농촌체류형-쉼터",
    question: "농업진흥구역에도 농촌체류형 쉼터를 둘 수 있나요?",
    laws: FARMLAND, must: ["농업진흥구역", "농촌체류형 쉼터"], boost: ["농촌체류형 쉼터", "편의 시설", "농막", "농업진흥구역"], popular: 2 },
  { key: "shelter-container-modular", subject: "농촌체류형 쉼터", facet: "site", category: "농촌체류형-쉼터",
    question: "농촌체류형 쉼터를 컨테이너·조립식 주택으로 둘 때 확인할 기준",
    laws: [...FARMLAND, ...BUILDING], must: ["가설건축물", "농촌체류형 쉼터"], boost: ["컨테이너", "조립식", "임시숙소", "축조신고"], popular: 2 },
  { key: "shelter-checklist", subject: "농촌체류형 쉼터", facet: "inquiry", category: "사례-faq",
    question: "농촌체류형 쉼터 설치 전 체크리스트: 땅·면적·도로·소방·신고",
    laws: [...FARMLAND, ...BUILDING, "fireSafety"], must: ["농촌체류형 쉼터"], boost: ["도로", "두 배", "주택용소방시설", "축조신고", "농지대장"], popular: 2 },
  // 농지 취득·관리
  { key: "farmland-weekend-limit", subject: "농지", facet: "site", category: "농지-취득-관리",
    question: "주말농장용 농지는 얼마까지 살 수 있나요? 주말·체험영농 1천㎡ 미만 기준",
    laws: FARMLAND, must: ["주말ㆍ체험영농"], boost: ["1천제곱미터", "세대원", "소유 상한", "주말ㆍ체험영농"], popular: 3 },
  { key: "farmland-certificate", subject: "농지", facet: "documents", category: "농지-취득-관리",
    question: "농지취득자격증명 발급 방법: 신청 서류와 주말·체험영농계획서",
    laws: FARMLAND, must: ["농지취득자격증명"], boost: ["주말ㆍ체험영농계획서", "농업경영계획서", "발급신청", "시ㆍ구ㆍ읍ㆍ면"], popular: 3 },
  { key: "farmland-disposal-order", subject: "농지", facet: "rejection", category: "농지-취득-관리",
    question: "산 농지에 농사를 짓지 않으면? 처분의무·처분명령과 이행강제금",
    laws: FARMLAND, must: ["처분명령", "농업경영에 이용하지"], boost: ["처분", "매수 청구", "이행강제금", "처분명령"], popular: 3 },
  { key: "farmland-enforcement-fine", subject: "농지", facet: "rejection", category: "농지-취득-관리",
    question: "농지 불법 사용 단속: 원상회복 명령과 이행강제금 부과 기준",
    laws: FARMLAND, must: ["원상회복", "이행강제금"], boost: ["원상회복", "100분의 25", "개별공시지가", "감정가격"], popular: 2 },
  { key: "farmland-farmer-criteria", subject: "농지", facet: "site", category: "농지-취득-관리",
    question: "농업인 기준은 무엇인가요? 경작 면적·종사 일수 요건",
    laws: FARMLAND, must: ["농업인"], boost: ["1천제곱미터", "90일", "농업경영", "농업인의 범위"], popular: 2 },
  { key: "farmland-register-check", subject: "농지", facet: "documents", category: "농지-취득-관리",
    question: "농지대장이란? 열람·발급 방법과 농막·쉼터 등재",
    laws: FARMLAND, must: ["농지대장"], boost: ["열람", "등본", "농지이용 정보", "변경신청"], popular: 1 },
  { key: "farmland-temporary-use", subject: "농지", facet: "procedure", category: "농지-취득-관리",
    question: "농지에 임시로 시설을 두려면: 타용도 일시사용 허가와 신고",
    laws: FARMLAND, must: ["타용도 일시사용"], boost: ["일시사용", "기간", "복구", "신고"], popular: 1, sister: ["농지전용"] },
  { key: "farmland-rent-out", subject: "농지", facet: "law", category: "농지-취득-관리",
    question: "농지를 남에게 빌려줄 수 있나요? 농지 임대차 요건과 기간",
    laws: FARMLAND, must: ["임대차"], boost: ["임대차 기간", "3년", "서면", "임대"], popular: 1 },
  // 농어촌민박
  { key: "minbak-airbnb", subject: "농어촌민박", facet: "law", category: "법령-정리",
    question: "시골집 에어비앤비 운영하려면? 농어촌민박 신고와 숙박 중개 플랫폼 확인 의무",
    laws: [...RURAL, "hygiene"], must: ["농어촌민박", "숙박업", "통신판매중개"], boost: ["통신판매중개", "영업신고증", "숙박업", "농어촌민박"], popular: 3 },
  { key: "minbak-fire-equipment", subject: "농어촌민박", facet: "operation", category: "건축-소방-위생",
    question: "농어촌민박 소화기·화재 대비 기준: 서비스·안전기준과 주택용 소방시설",
    laws: [...RURAL, "fireSafety"], must: ["농어촌민박", "소화기", "주택용소방시설"], boost: ["소화기", "주택용소방시설", "안전기준", "소방"], popular: 2 },
  { key: "minbak-vacant-house", subject: "농어촌민박", facet: "site", category: "농어촌민박-신고",
    question: "시골 빈집으로 민박할 수 있나요? 빈집 정비 제도와 민박 신고 요건",
    laws: RURAL, must: ["빈집", "농어촌민박"], boost: ["빈집", "활용", "소유", "거주"], popular: 2 },
  { key: "minbak-side-income", subject: "농어촌민박", facet: "cost", category: "세금-기초",
    question: "농가 부업으로 민박하면 세금은? 농어가부업소득 비과세 범위",
    laws: [...RURAL, "incomeTaxDecree"], must: ["농어가부업소득", "농어촌민박"], boost: ["3천만원", "민박", "농어가부업소득", "비과세"], popular: 2 },
  { key: "minbak-weekend-farm-business", subject: "공통", facet: "law", category: "법령-정리",
    question: "주말농원사업이란? 농어촌정비법상 주말농원·농어촌민박 비교",
    laws: RURAL, must: ["주말농원", "농어촌민박"], boost: ["주말영농", "체험영농", "임대", "농어촌관광휴양사업"], popular: 1, sister: ["관광농원"] },
  // 공통·건축
  { key: "rural-second-home-options", subject: "공통", facet: "lawsummary", category: "법령-정리",
    question: "5도2촌·세컨하우스 준비: 농막·농촌체류형 쉼터·농촌 주택 비교",
    laws: [...FARMLAND, ...BUILDING], must: ["농막", "농촌체류형 쉼터", "단독주택"], boost: ["임시숙소", "주거", "연면적", "가설건축물"], popular: 3 },
  { key: "temp-building-report", subject: "공통", facet: "procedure", category: "건축-소방-위생",
    question: "가설건축물 축조신고 대상과 절차: 컨테이너·조립식 창고",
    laws: BUILDING, must: ["가설건축물"], boost: ["컨테이너", "축조", "신고", "존치기간"], popular: 2 },
  { key: "rural-house-build-report", subject: "공통", facet: "procedure", category: "건축-소방-위생",
    question: "시골에 작은 집 지을 때 건축허가와 건축신고의 차이",
    laws: BUILDING, must: ["건축신고"], boost: ["연면적", "읍ㆍ면", "신고", "200제곱미터"], popular: 2 },
];
