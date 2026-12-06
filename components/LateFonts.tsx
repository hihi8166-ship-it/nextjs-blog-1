"use client";

import { useEffect } from "react";

const FONT_CSS = "https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@700&display=swap";

/**
 * 페이지 로드가 끝난 뒤 제목용 명조(Noto Serif KR 700) 스타일시트를 붙이고 <html data-fonts="1">로 적용한다.
 * 그 전까지는 기기에 있는 명조로 보이므로 웹폰트가 첫 화면 표시를 늦추지 않는다.
 * 한글은 글자 묶음별로 나뉘어 있어 화면에 쓰인 글자의 묶음만 내려받는다. 두 번째 방문부터는 캐시에서 바로 바뀐다.
 */
export default function LateFonts() {
  useEffect(() => {
    const apply = () => {
      if (!document.querySelector(`link[href="${FONT_CSS}"]`)) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = FONT_CSS;
        document.head.appendChild(link);
      }
      document.documentElement.dataset.fonts = "1";
    };
    if (document.readyState === "complete") {
      apply();
      return;
    }
    window.addEventListener("load", apply, { once: true });
    return () => window.removeEventListener("load", apply);
  }, []);
  return null;
}
