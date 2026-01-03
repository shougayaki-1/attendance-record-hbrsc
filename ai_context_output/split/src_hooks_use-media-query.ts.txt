"use client";

import { useState, useEffect } from "react";

export function useMediaQuery(query: string) {
  // SSR時はfalse、クライアントでも初期レンダリングはfalse
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    // マウント後にメディアクエリを評価
    const media = window.matchMedia(query);

    // 初期値をセット
    setMatches(media.matches);

    const listener = (event: MediaQueryListEvent) => {
      setMatches(event.matches);
    };

    // モダンブラウザ対応
    if (media.addEventListener) {
      media.addEventListener("change", listener);
    } else {
      // 古いブラウザ（Safari等）のフォールバック
      media.addListener(listener);
    }

    return () => {
      if (media.removeEventListener) {
        media.removeEventListener("change", listener);
      } else {
        media.removeListener(listener);
      }
    };
  }, [query]);

  return matches;
}