import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import texts from "@/content/texts.json";

export type Lang = "ru" | "en" | "pl";

type Translations = Record<string, Record<Lang, string>>;

const t: Translations = texts as Translations;

interface I18nContextType {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nContextType>({
  lang: "ru",
  setLang: () => {},
  t: (key) => key,
});

const LANGS: Lang[] = ["pl", "ru", "en"];
const STORAGE_KEY = "finbiz-lang";

function initialLang(): Lang {
  if (typeof window === "undefined") return "pl";
  const fromUrl = new URLSearchParams(window.location.search).get("lang");
  if (fromUrl && LANGS.includes(fromUrl as Lang)) return fromUrl as Lang;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && LANGS.includes(saved as Lang)) return saved as Lang;
  } catch {
    // storage unavailable (private mode, sandboxed preview)
  }
  return "pl";
}

export const I18nProvider = ({ children }: { children: ReactNode }) => {
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  const setLang = (next: Lang) => setLangState(next);

  const translate = (key: string): string => {
    return t[key]?.[lang] ?? key;
  };

  return (
    <I18nContext.Provider value={{ lang, setLang, t: translate }}>
      {children}
    </I18nContext.Provider>
  );
};

export const useI18n = () => useContext(I18nContext);
