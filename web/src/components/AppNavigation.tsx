import { useEffect, useRef, useState } from "react";
import { ClipboardList, LayoutDashboard, LogOut, Menu, X } from "lucide-react";
import { LanguageSelector, useLocale } from "../locale";

type Props = {
  page: "dashboard" | "assessment";
  onNavigate: (page: "dashboard" | "assessment") => void;
  onLogout: () => void;
};

export function Brand() {
  return <span className="app-brand" dir="ltr" lang="en">
    <img src="/orthosight.jpg" width="42" height="42" alt="" />OrthoSight
  </span>;
}

export function AppNavigation({ page, onNavigate, onLogout }: Props) {
  const { locale } = useLocale();
  const ur = locale === "ur";
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(() => window.matchMedia?.("(max-width: 899px)")?.matches ?? false);
  const trigger = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const title = ur ? "مرکزی مینو" : "Main navigation";

  function close() {
    drawer.current?.close?.();
    setOpen(false);
    trigger.current?.focus();
  }
  useEffect(() => {
    if (!open) return;
    const dialog = drawer.current;
    if (dialog?.showModal) dialog.showModal();
    else dialog?.setAttribute("open", "");

  }, [open]);

  useEffect(() => {
    const query = window.matchMedia?.("(max-width: 899px)");
    function update(event: MediaQueryListEvent) {
      setMobile(event.matches);
      if (!event.matches) setOpen(false);
    }
    query?.addEventListener?.("change", update);
    return () => query?.removeEventListener?.("change", update);
  }, []);

  const links = <nav className="side-links" aria-label={title}>
    <div className="side-heading"><Brand />
      {open && <button className="icon-button" aria-label={ur ? "مینو بند کریں" : "Close menu"} onClick={close}><X /></button>}
    </div>
    {(["dashboard", "assessment"] as const).map(route => (
      <a key={route} href={`/${route}`} aria-current={page === route ? "page" : undefined}
        onClick={event => { event.preventDefault(); if (open) close(); onNavigate(route); }}>
        {route === "dashboard"
          ? <><LayoutDashboard />{ur ? "ڈیش بورڈ" : "Dashboard"}</>
          : <><ClipboardList />{ur ? "جانچ شروع کریں" : "Start assessment"}</>}
      </a>
    ))}
    <div className="side-bottom">
      {!mobile && <LanguageSelector />}
      <button onClick={() => { if (open) close(); onLogout(); }}><LogOut />{ur ? "لاگ آؤٹ" : "Logout"}</button>
    </div>
  </nav>;

  return <div className="navigation-shell" onKeyDown={event => {
    if (open && event.key === "Escape") { event.preventDefault(); close(); }
  }}>
    <div className="mobile-tools">
      <button ref={trigger} className="icon-button" aria-label={ur ? "مینو" : "Menu"} aria-expanded={open}
        aria-haspopup="dialog" onClick={() => setOpen(true)}><Menu /></button>
      <Brand />{mobile && <LanguageSelector />}
    </div>
    {open ? <dialog ref={drawer} className="side-drawer" aria-label={title}
      onCancel={close} onClick={event => { if (event.target === event.currentTarget) close(); }}>
      {links}
    </dialog> : <aside className="desktop-sidebar">{links}</aside>}
  </div>;
}
