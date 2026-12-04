import { useEffect, useMemo, useRef, useState } from "react";
import { useRoom, type RoomMsg } from "../lib/room";
import { useApp } from "../store";
import { listen, canListen } from "../lib/speech";
import Icon from "./Icon";
import type { Key } from "../i18n";

const QUICK: Key[] = ["qLove", "qOk", "qThanks", "qCall"];
const initial = (name: string) => (name.trim().slice(0, 1) || "?").toUpperCase();

type Item = { kind: "day"; key: string; label: string } | { kind: "msg"; key: string; m: RoomMsg; first: boolean };

/**
 * Messenger-style family chat: a header (who you are talking to + video call), the conversation,
 * quick replies and a message box that is always visible. Used by the resident page and by the family page.
 */
export default function RoomView({ me, aside, full = false }: { me: "resident" | "family"; aside?: React.ReactNode; full?: boolean }) {
  const { t, lang } = useApp();
  const { status, peers, myId, known, messages, sendChat, call, callError, markRead } = useRoom();
  const [text, setText] = useState("");
  const [hearing, setHearing] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { markRead(); end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const target = me === "resident" ? "family" : "resident";
  const others = peers.filter((p) => p.id !== myId && p.role === target);
  const offline = me === "resident" ? known.filter((k) => !others.some((p) => p.name === k)) : [];
  const online = status === "online";
  const loc = lang === "th" ? "th-TH" : "en-GB";

  // conversation with a date label when the day changes, and the sender's name once per run of messages
  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    let lastDay = "";
    let lastFrom = "";
    const today = new Date().toDateString();
    for (const m of messages) {
      const d = new Date(m.at);
      const day = d.toDateString();
      if (day !== lastDay) {
        out.push({ kind: "day", key: "d" + day, label: day === today ? t("today") : d.toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long" }) });
        lastDay = day; lastFrom = "";
      }
      out.push({ kind: "msg", key: m.id, m, first: m.from + m.role !== lastFrom });
      lastFrom = m.from + m.role;
    }
    return out;
  }, [messages, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  function submit(e?: React.FormEvent, v = text) {
    e?.preventDefault();
    v = v.trim();
    if (!v || !online) return;
    sendChat(v);
    setText("");
  }
  function dictate() {
    if (hearing) return;
    setHearing(true);
    listen(lang, (txt) => submit(undefined, txt), () => setHearing(false));
  }

  // header: the family member talks to the resident; the resident talks to the whole family group
  const headName = me === "family" ? (others[0]?.name ?? t("residentOnline")) : t("family");
  const headStatus = me === "family"
    ? (!online ? t("connecting") : others.length ? t("online") : t("offline"))
    : (!online ? t("connecting") : `${others.length} ${t("online")}`);
  const headLive = online && others.length > 0;

  const chat = (
    <section className={`fc${full ? " full" : ""}`}>
      <header className="fc-head">
        <span className="fc-head-av">{me === "family" ? initial(headName) : <Icon name="users" size={22} />}</span>
        <div className="fc-head-text">
          <b>{headName}</b>
          <span><i className={`dot ${headLive ? "ok" : ""}`} /> {headStatus}</span>
        </div>
        {me === "family" && others[0] && (
          <button className="fc-call" onClick={() => call(others[0])} aria-label={t("videoCall")}><Icon name="video" size={22} /> {t("videoCall")}</button>
        )}
      </header>

      <div className="fc-body">
        {callError && <p className="fc-alert">{callError === "https" ? t("needHttps") : t("cameraBlocked")}</p>}
        {items.length === 0 && (
          <div className="fc-empty">
            <span><Icon name="chat" size={30} /></span>
            <b>{t("noMessages")}</b>
          </div>
        )}
        {items.map((it) => {
          if (it.kind === "day") return <div key={it.key} className="fc-day"><span>{it.label}</span></div>;
          const { m, first } = it;
          const mine = m.role === me;
          return (
            <div key={it.key} className={`fc-msg ${mine ? "mine" : "theirs"}${first ? " first" : ""}`}>
              {!mine && <span className={`fc-av${first ? "" : " ghost"}`}>{initial(m.from)}</span>}
              <div className="fc-col">
                {!mine && first && <div className="fc-name">{m.from}</div>}
                <div className="fc-bubble">
                  {m.text}
                  <span className="fc-time">{new Date(m.at).toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" })}</span>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>

      <div className="fc-quick">
        {QUICK.map((q) => <button key={q} type="button" onClick={() => submit(undefined, t(q))}>{t(q)}</button>)}
      </div>
      <form className="fc-composer" onSubmit={submit}>
        {me === "resident" && canListen() && (
          <button type="button" className={`fc-mic${hearing ? " on" : ""}`} onClick={dictate} aria-label={t("voiceOn")}><Icon name="mic" size={22} /></button>
        )}
        <input value={text} placeholder={t("typeHere")} onChange={(e) => setText(e.target.value)} enterKeyHint="send" />
        <button type="submit" className="fc-send" aria-label={t("send")} disabled={!online || !text.trim()}><Icon name="send" size={22} /></button>
      </form>
    </section>
  );

  // people list (resident side only): who is here, with a call button for each
  const people = me === "resident" && (
    <div className="card fc-people">
      <h2><i className={`dot ${online ? "ok" : "bad"}`} /> {t("familyOnline")}</h2>
      {!online && <p className="muted">{t("connecting")}</p>}
      {online && others.length === 0 && <p className="muted">{t("nobodyOnline")}</p>}
      {others.map((p) => (
        <div key={p.id} className="fc-person">
          <span className="fc-av gold">{initial(p.name)}</span>
          <div className="grow"><b>{p.name}</b><div className="muted"><i className="dot ok" /> {t("online")}</div></div>
          <button className="fc-call small" onClick={() => call(p)}><Icon name="video" size={20} /> {t("videoCall")}</button>
        </div>
      ))}
      {offline.map((k) => (
        <div key={k} className="fc-person off">
          <span className="fc-av">{initial(k)}</span>
          <div className="grow"><b>{k}</b><div className="muted">{t("offline")}</div></div>
        </div>
      ))}
      {callError && <p className="msg-bad">{callError === "https" ? t("needHttps") : t("cameraBlocked")}</p>}
    </div>
  );

  if (me === "family") return chat;

  return (
    <div className="roomview">
      <div className="rv-side">{aside}{people}</div>
      <div className="rv-main">{chat}</div>
    </div>
  );
}
