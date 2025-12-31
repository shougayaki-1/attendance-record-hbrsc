import { useState, useEffect } from "react";

export function useMediaQuery(query: string) {
  // 初期値をfalseにしておく (SSR対策)
  const [value, setValue] = useState(false);

  useEffect(() => {
    const result = window.matchMedia(query);

    // マウント時に一度だけ値をセット
    setValue(result.matches);

    function onChange(event: MediaQueryListEvent) {
      setValue(event.matches);
    }

    result.addEventListener("change", onChange);
    return () => result.removeEventListener("change", onChange);
  }, [query]);

  return value;
}