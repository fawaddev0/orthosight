import { createContext, useContext } from "react";

export type Locale = "en" | "ur";
export const LocaleContext = createContext<{ locale: Locale; setLocale: (locale: Locale) => void } | null>(null);
export function useLocale() { return useContext(LocaleContext) ?? { locale: "en" as Locale, setLocale: (_locale: Locale) => {} }; }
export function LanguageSelector() {
  const { locale, setLocale } = useLocale();
  return <div className="shoulder-locale" role="group" aria-label={locale === "ur" ? "زبان منتخب کریں" : "Select language"}>
    <button type="button" lang="en" dir="ltr" aria-pressed={locale === "en"} onClick={() => setLocale("en")}>English</button>
    <button type="button" lang="ur" dir="rtl" aria-pressed={locale === "ur"} onClick={() => setLocale("ur")}>اردو</button>
  </div>;
}
