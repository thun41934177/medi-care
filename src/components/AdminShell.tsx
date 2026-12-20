import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useApp } from "../store";
import { useAuth } from "../lib/auth";
import type { Key } from "../i18n";
import Logo from "./Logo";
import Icon, { IconName } from "./Icon";

/** Shortcuts to the sections of the admin dashboard (they scroll to the section). */
const ITEMS: { hash: string; icon: IconName; label: Key }[] = [
  { hash: "", icon: "home", label: "adminHome" },
  { hash: "#alerts", icon: "alert", label: "openAlerts" },
  { hash: "#residents", icon: "users", label: "residents" },
  { hash: "#add", icon: "plus", label: "addUser" },
  { hash: "#account", icon: "gear", label: "yourAccount" },
];

/**
 * Frame for every administrator page, built like the resident screens:
 * green kanok sidebar (tablet/desktop), the identification banner with date and time,
 * and a simple top bar on phones.
 */
export default function AdminShell({ children }: { children: React.ReactNode }) {
  const { t, lang, set } = useApp();
  const { user, logout } = useAuth();
  const loc = useLocation();
  const [now, setNow] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 20_000); return () => clearInterval(id); }, []);
  const locale = lang === "th" ? "th-TH" : "en-GB";

  const isActive = (hash: string) =>
    hash === "#residents" ? loc.pathname.startsWith("/admin/users") || (loc.pathname === "/admin" && loc.hash === hash)
      : loc.pathname === "/admin" && (loc.hash || "") === hash;

  const langSwitch = (cls: string, onCls: string) => (
    <div className={cls}>
      <button className={lang === "en" ? onCls : ""} onClick={() => set({ lang: "en" })}>EN</button>
      <button className={lang === "th" ? onCls : ""} onClick={() => set({ lang: "th" })}>ไทย</button>
    </div>
  );

  return (
    <>
      {/* phones: top bar */}
      <div className="appbar admin-top">
        <Link to="/admin" className="brandmark"><Logo size={28} color="#0b4a32" /><span className="bm-text">MEDICARE</span></Link>
        <span className="grow" />
        {langSwitch("seg", "primary")}
        <button className="small" onClick={logout}>{t("signOut")}</button>
      </div>

      {/* tablets / desktops: the same green sidebar as the resident screens */}
      <aside className="sidebar">
        <Link to="/admin" className="side-brand">
          <Logo size={34} color="#e2c35a" />
          <span>MEDICARE</span>
        </Link>
        <div className="side-role">{t("adminConsole")}</div>
        <nav className="side-nav">
          {ITEMS.map((x) => (
            <Link key={x.label} to={`/admin${x.hash}`} className={`side-link${isActive(x.hash) ? " active" : ""}`}>
              <Icon name={x.icon} size={26} />
              <span>{t(x.label)}</span>
            </Link>
          ))}
        </nav>
        <div className="side-bottom">
          {langSwitch("side-lang", "on")}
          <button className="side-out" onClick={logout}>{t("signOut")}</button>
        </div>
      </aside>

      <div className="has-chrome">
        <div className="banner">
          <div className="banner-id">
            <span className="banner-label">{t("adminConsole")}</span>
            <b>{user?.name}</b>
            <span className="banner-sep" />
            <span className="banner-label">@</span>
            <b>{user?.username}</b>
          </div>
          <div className="banner-time">
            <span>{now.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>
            <b>{now.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}</b>
          </div>
        </div>
        <main className="page admin-page">{children}</main>
      </div>
    </>
  );
}
