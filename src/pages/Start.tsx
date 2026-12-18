import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { useApp } from "../store";
import { speak } from "../lib/speech";
import Icon from "../components/Icon";
import Logo from "../components/Logo";
import { SplashArt } from "../components/ThaiArt";
import type { Key } from "../i18n";

const FEATURES: { key: Key; ico: "kumarn" | "pill" | "video" | "game" }[] = [
  { key: "featKumarn", ico: "kumarn" },
  { key: "featMeds", ico: "pill" },
  { key: "featFamily", ico: "video" },
  { key: "featGames", ico: "game" },
];

/** Start screen: deep jade backdrop, gold kanok ornaments and a vector Thai temple scene. */
export default function Start() {
  const { t, lang, set } = useApp();
  const nav = useNavigate();
  const { user } = useAuth();
  return (
    <div className="splash">
      <div className="langpill">
        <Icon name="globe" size={34} stroke={1.6} />
        <button className={lang === "en" ? "on" : ""} onClick={() => set({ lang: "en" })}>EN</button>
        <i />
        <button className={lang === "th" ? "on" : ""} onClick={() => set({ lang: "th" })}>ภาษาไทย</button>
      </div>

      <div className="splash-art" aria-hidden="true">
        <SplashArt />
      </div>

      <div className="splash-body">
        <div className="splash-brandrow">
          <span className="splash-logo"><Logo size={54} color="#f3d98b" /></span>
          <div className="sawasdee">สวัสดี · ยินดีต้อนรับ</div>
        </div>
        <h1 className="brand">{t("appName")}</h1>
        <p className="lead">{t("startDesc")}</p>

        <div className="splash-feats">
          {FEATURES.map((f) => (
            <span key={f.key} className="splash-feat">
              <Icon name={f.ico} size={20} />
              {t(f.key)}
            </span>
          ))}
        </div>

        <div className="cta-row">
          <button className="cta" onClick={() => { speak(t("welcome"), lang); nav(user ? (user.isAdmin ? "/admin" : "/home") : "/login"); }}>
            {t("getStarted")} <Icon name="arrow" size={32} stroke={2.6} />
          </button>
          <Link to="/admin/login" className="cta cta-admin">
            <Icon name="gear" size={26} stroke={2.2} /> {t("adminSignIn")}
          </Link>
        </div>
        <p className="cta-hint">{t("startRoles")}</p>
      </div>
    </div>
  );
}
