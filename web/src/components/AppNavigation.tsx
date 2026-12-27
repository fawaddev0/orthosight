import { useLocale } from "../locale";
import { useLayoutEffect, useRef, useState } from "react";

type Page = "dashboard" | "assessment";

type Props = {
  page: Page;
  onNavigate: (page: Page) => void;
  onLogout: () => void;
};

export function AppNavigation({ page, onNavigate, onLogout }: Props) {
  const { locale } = useLocale();
  const ur = locale === "ur";
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = nav.current;
    if (!element) return;
    const update = () => document.documentElement.style.setProperty("--app-nav-height", `${element.getBoundingClientRect().height}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => { observer.disconnect(); document.documentElement.style.removeProperty("--app-nav-height"); };
  }, []);
  function select(next: Page) {
    setOpen(false);
    onNavigate(next);
  }
  return <nav ref={nav} className="app-nav" lang={locale} dir={ur ? "rtl" : "ltr"} aria-label={ur ? "مرکزی مینو" : "Main navigation"} onKeyDown={(event) => {
    if (event.key === "Escape" && open) {
      setOpen(false);
      menuButton.current?.focus();
    }
  }}>
    <span className="brand">✳ OrthoSight</span>
    <button ref={menuButton} type="button" className="nav-menu-toggle" aria-label={ur ? "مینو" : "Menu"} aria-expanded={open} aria-controls="app-nav-links" onClick={() => setOpen(!open)}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg></button>
    <div id="app-nav-links" className={`app-nav-links${open ? " is-open" : ""}`}>
      <a href="/dashboard" aria-current={page === "dashboard" ? "page" : undefined} onClick={(event) => { event.preventDefault(); select("dashboard"); }}>{ur ? "ڈیش بورڈ" : "Dashboard"}</a>
      <a href="/assessment" aria-current={page === "assessment" ? "page" : undefined} onClick={(event) => { event.preventDefault(); select("assessment"); }}>{ur ? "جانچ شروع کریں" : "Start assessment"}</a>
      <button type="button" className="logout-button" onClick={() => { setOpen(false); onLogout(); }}>{ur ? "لاگ آؤٹ" : "Logout"}</button>
    </div>
  </nav>;
}
