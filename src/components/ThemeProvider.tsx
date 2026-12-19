"use client";

import { createContext, useContext, useEffect, useState } from "react";

interface ThemeContextValue {
  dark: boolean;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({ dark: false, toggle: () => {} });

const THEME_KEY = "tokenwise:theme:v1";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved === "dark" || saved === "light") {
        const isDark = saved === "dark";
        document.documentElement.dataset.theme = isDark ? "dark" : "light";
        // eslint-disable-next-line react-hooks/set-state-in-effect -- sync persisted preference once after mount
        setDark(isDark);
      }
    } catch {
      // Ignore storage failures in restricted browsing modes.
    }
  }, []);

  function toggle() {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.dataset.theme = next ? "dark" : "light";
      try {
        window.localStorage.setItem(THEME_KEY, next ? "dark" : "light");
      } catch {
        // Ignore storage failures.
      }
      return next;
    });
  }

  return <ThemeContext.Provider value={{ dark, toggle }}>{children}</ThemeContext.Provider>;
}

export function useStudioTheme() {
  return useContext(ThemeContext);
}
