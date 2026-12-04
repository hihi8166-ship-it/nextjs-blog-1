"use client";

import { useEffect } from "react";

/**
 * 페이지 로드가 끝난 뒤 <html data-fonts="1">을 붙여 제목 명조 웹폰트를 적용한다.
 * 그 전까지는 기기에 있는 명조로 보이므로, 웹폰트(한글 수백 KB)가 첫 화면 표시를 늦추지 않는다.
 * 두 번째 방문부터는 폰트가 캐시에 있어 거의 바로 바뀐다.
 */
export default function LateFonts() {
  useEffect(() => {
    const apply = () => {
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
