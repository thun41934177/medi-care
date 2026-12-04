import { useState } from "react";
import { useParams } from "react-router-dom";
import { useApp } from "../store";
import { useRoom } from "../lib/room";
import RoomView from "../components/RoomView";
import Logo from "../components/Logo";

/** Family member's page (opened from the invite link or QR code on their own phone). */
export default function Join() {
  const { code = "" } = useParams();
  const { t, lang, set } = useApp();
  const { connect, role } = useRoom();
  const [name, setName] = useState(() => { try { return localStorage.getItem("familyName") || ""; } catch { return ""; } });

  function join(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    try { localStorage.setItem("familyName", n); } catch { /* ignore */ }
    connect({ room: code, role: "family", name: n });
  }

  const langSwitch = (cls: string) => (
    <div className={`seg ${cls}`}>
      <button className={lang === "en" ? "primary" : ""} onClick={() => set({ lang: "en" })}>EN</button>
      <button className={lang === "th" ? "primary" : ""} onClick={() => set({ lang: "th" })}>ไทย</button>
    </div>
  );

  // step 1: a warm welcome asking for the visitor's name
  if (role !== "family") {
    return (
      <div className="login">
        <div className="login-top">{langSwitch("lang-light")}</div>
        <form className="login-card" onSubmit={join}>
          <div className="sawasdee dark">สวัสดี · ยินดีต้อนรับ</div>
          <div className="login-brand"><Logo size={44} color="#0b4a32" /><span>MEDICARE</span></div>
          <h1>{t("joinTitle")}</h1>
          <p className="muted">{t("joinHelp")}</p>
          <label>{t("yourName")}</label>
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" autoFocus required />
          <button className="primary login-btn" type="submit">{t("joinBtn")}</button>
        </form>
      </div>
    );
  }

  // step 2: the conversation, full height with the message box always in view
  return (
    <div className="join-page">
      <header className="join-bar">
        <span className="brandmark"><Logo size={28} color="#e2c35a" /><span>MEDICARE</span></span>
        {langSwitch("lang-dark")}
      </header>
      <main className="join-main">
        <RoomView me="family" full />
      </main>
    </div>
  );
}
