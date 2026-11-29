"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n-pulses";

interface LanguageContextValue {
  locale: Locale;
  isEn: boolean;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  locale: "th",
  isEn: false,
  setLocale: () => {},
  toggleLocale: () => {},
});

const STORAGE_KEY = "painaidee_lang";
const COOKIE_KEY = "painaidee_lang";

function readStoredLocale(): Locale {
  if (typeof window === "undefined") return "th";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "th") return saved;
  } catch {
    // Ignore storage access errors
  }
  if (typeof document !== "undefined") {
    const match = document.cookie.match(/(?:^|;\s*)painaidee_lang=(th|en)/);
    if (match?.[1] === "en" || match?.[1] === "th") return match[1];
  }
  return "th";
}

function persistLocale(next: Locale) {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
    }
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = next;
    document.cookie = `${COOKIE_KEY}=${next}; path=/; max-age=31536000; SameSite=Lax`;
  }
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("th");

  useEffect(() => {
    const initial = readStoredLocale();
    setLocaleState(initial);
    document.documentElement.lang = initial;
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    persistLocale(next);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const next: Locale = prev === "th" ? "en" : "th";
      persistLocale(next);
      return next;
    });
  }, []);

  return (
    <LanguageContext.Provider value={{ locale, isEn: locale === "en", setLocale, toggleLocale }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
