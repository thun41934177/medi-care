import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useApp } from "../store";
import { useAuth } from "../lib/auth";
import { speak, speakChunk, cleanForSpeech, readableReply, speechCut, listen, canListen, looksLikeEmergency, stopSpeaking, isSpeaking, markSpeechTail } from "../lib/speech";
import { streamChat } from "../lib/chatStream";
import { watchResident, tidyReply, attentionCount, Watch } from "../lib/watch";
import KumarnAvatar, { Mood } from "../components/KumarnAvatar";
import Icon from "../components/Icon";

/**
 * Kumarn: the app's AI assistant. One conversation, two ways to have it:
 *  - Call: hands-free voice, big avatar with captions (replaces the old "Call AI friend" page)
 *  - Chat: message history, typing or dictating, replies read aloud if wanted (replaces "Talk to AI")
 * He also watches the resident's day (lib/watch) and brings up missed medicines and out-of-range readings.
 */

type Mode = "call" | "chat";
type Phase = "idle" | "listening" | "thinking" | "speaking";
interface Msg { role: "user" | "assistant"; content: string; notice?: boolean }

const MODEL_URL = "/models/Kumarn.vrm";

const T = {
  title: { en: "Kumarn", th: "กุมาร" },
  sub: { en: "Your AI helper", th: "ผู้ช่วย AI ของคุณ" },
  call: { en: "Call", th: "โทร" },
  chat: { en: "Chat", th: "แชต" },
  hello: { en: (n: string) => `Hello ${n}! I am Kumarn, your little helper.`, th: (n: string) => `สวัสดีครับคุณ${/^[A-Za-z]/.test(n) ? " " : ""}${n} ผมชื่อกุมาร เป็นผู้ช่วยตัวน้อยของคุณครับ` },
  allGood: { en: "Everything looks good today. What shall we talk about?", th: "วันนี้ทุกอย่างดูดีครับ อยากคุยเรื่องอะไรดีครับ" },
  imHere: { en: "I am listening. What would you like to talk about?", th: "ผมฟังอยู่ครับ อยากคุยเรื่องอะไรดีครับ" },
  noticed: { en: "Kumarn noticed", th: "กุมารสังเกตว่า" },
  nothing: { en: "Nothing to worry about right now.", th: "ตอนนี้ไม่มีอะไรต้องกังวลครับ" },
  listening: { en: "Kumarn is listening...", th: "กุมารกำลังฟัง..." },
  thinking: { en: "Kumarn is thinking...", th: "กุมารกำลังคิด..." },
  speaking: { en: "Tap Kumarn to interrupt", th: "แตะกุมารเพื่อพูดแทรก" },
  paused: { en: "Tap Kumarn to talk again", th: "แตะกุมารเพื่อคุยต่อ" },
  muted: { en: "Microphone is off", th: "ปิดไมโครโฟนอยู่" },
  type: { en: "Type a message to Kumarn...", th: "พิมพ์ข้อความถึงกุมาร..." },
  readAloud: { en: "Read replies aloud", th: "อ่านคำตอบออกเสียง" },
  listen: { en: "Listen", th: "ฟัง" },
  mute: { en: "Mute", th: "ปิดไมค์" },
  unmute: { en: "Unmute", th: "เปิดไมค์" },
  endCall: { en: "End call", th: "วางสาย" },
  toChat: { en: "Chat", th: "แชต" },
  dictate: { en: "Speak instead of typing", th: "พูดแทนการพิมพ์" },
  noMic: { en: "Voice does not work in this browser. Use Chrome or Safari and allow the microphone, or type instead.", th: "เบราว์เซอร์นี้ใช้เสียงไม่ได้ ใช้ Chrome หรือ Safari และอนุญาตไมโครโฟน หรือพิมพ์แทนครับ" },
  help: { en: "Do you need help? Press the red button to call a caregiver.", th: "ต้องการความช่วยเหลือไหมครับ กดปุ่มสีแดงเพื่อเรียกพนักงาน" },
  error: { en: "Sorry, I cannot answer right now. Please ask a caregiver.", th: "ขอโทษครับ ตอนนี้ผมตอบไม่ได้ กรุณาเรียกพนักงานนะครับ" },
  credit: { en: "Kumarn model © 2026 Pakasit Kohkayasit", th: "โมเดลกุมาร © 2026 Pakasit Kohkayasit" },
  chips: {
    en: ["How am I doing today?", "Which medicine is next?", "Tell me a short story", "Let's play a game"],
    th: ["วันนี้ฉันเป็นอย่างไรบ้าง", "ยาตัวต่อไปคืออะไร", "เล่านิทานสั้น ๆ ให้ฟังหน่อย", "เล่นเกมกันไหม"],
  },
};

const robot = (emotion: string) =>
  fetch("/api/robot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "face", emotion }) }).catch(() => {});

/** A playful message makes Kumarn laugh out loud for a moment. */
const PLAYFUL = /\b(haha+|hehe+|lol|lmao|funny|joke)\b|555|😂|🤣|ตลก|ขำ|ฮา/i;

export default function Kumarn() {
  const { lang, provider, autoSpeak, set } = useApp();
  const { user } = useAuth();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const mode: Mode = params.get("mode") === "call" ? "call" : "chat";
  const L = lang;

  const [phase, setPhase] = useState<Phase>("idle");
  const [mood, setMood] = useState<Mood>("relaxed");
  const [wave, setWave] = useState(0);
  const [laugh, setLaugh] = useState(0);
  const [clap, setClap] = useState(0);
  const [watch, setWatch] = useState<Watch | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [interim, setInterim] = useState("");
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [emergency, setEmergency] = useState(false);
  const [typed, setTyped] = useState("");
  const [micOk] = useState(() => canListen());
  const [ready, setReady] = useState(false); // avatar on screen (or given up waiting)

  const active = useRef(true);
  const modeRef = useRef(mode);
  const autoSpeakRef = useRef(autoSpeak);
  const handsFree = useRef(false); // call mode: listen again after every reply
  const mutedRef = useRef(false);
  const gen = useRef(0); // bumps whenever a turn is interrupted, so stale callbacks do nothing
  const msgsRef = useRef<Msg[]>([]);
  const rec = useRef<{ abort: () => void } | null>(null);
  const ac = useRef<AbortController | null>(null);
  const silent = useRef(0);
  const told = useRef(new Set<string>()); // notices already brought up
  const greeted = useRef(false);
  const listEnd = useRef<HTMLDivElement>(null);
  modeRef.current = mode;
  autoSpeakRef.current = autoSpeak;
  const name = user?.name ?? "";
  /** Kumarn speaks out loud in a call, and in chat when "read replies aloud" is on. */
  const voiceOn = () => modeRef.current === "call" || autoSpeakRef.current;

  /* ---------- conversation history ---------- */
  const push = (m: Msg) => { msgsRef.current = [...msgsRef.current, m]; setMsgs(msgsRef.current); return msgsRef.current.length - 1; };
  const update = (i: number, content: string) => {
    const a = msgsRef.current.slice();
    a[i] = { ...a[i], content };
    msgsRef.current = a;
    setMsgs(a);
  };
  useEffect(() => {
    let dead = false;
    const box = listEnd.current?.parentElement;
    const scroll = () => { if (!dead) listEnd.current?.scrollIntoView({ block: "end" }); };
    const pinTop = () => {
      if (dead) return;
      // a very first, long greeting reads better from its start than from its end
      const first = box?.querySelector<HTMLElement>(".kn-msg");
      if (msgs.length === 1 && first && box && first.offsetHeight > box.clientHeight) first.scrollIntoView({ block: "start" });
      else scroll();
    };
    // wait for the bubble (and the web font) to get its real height before pinning
    const raf = requestAnimationFrame(pinTop);
    const t = setTimeout(pinTop, 120);
    document.fonts?.ready.then(pinTop).catch(() => {});
    return () => { dead = true; cancelAnimationFrame(raf); clearTimeout(t); };
  }, [msgs, interim, mode]);

  /* ---------- monitoring: re-check the resident's day every 30 s ---------- */
  useEffect(() => {
    active.current = true;
    const read = () => watchResident(L)
      .then((w) => { if (active.current) setWatch(w); return true; })
      .catch(() => false);
    const refresh = () => {
      read().then((ok) => {
        // The very first read can happen while the local database is still opening.
        if (ok === false && active.current) setTimeout(() => { if (active.current) read(); }, 1200);
      });
    };
    refresh();
    const id = setInterval(refresh, 30_000);
    const giveUp = setTimeout(() => setReady(true), 8000); // greet even if the 3D model is slow or fails
    return () => {
      active.current = false;
      clearInterval(id);
      clearTimeout(giveUp);
      gen.current++;
      ac.current?.abort();
      rec.current?.abort();
      stopSpeaking();
      robot("neutral");
    };
  }, [L]);

  // Greet once, then bring up anything new that needs attention
  useEffect(() => {
    if (!ready) return;
    if (!watch) {
      // Local data did not arrive: still say hello rather than showing an empty page.
      if (greeted.current) return;
      const id = setTimeout(() => {
        if (!active.current || greeted.current) return;
        greeted.current = true;
        setWave((w) => w + 1);
        say(`${T.hello[L](name)} ${T.allGood[L]}`, "happy");
      }, 1200);
      return () => clearTimeout(id);
    }
    const important = watch.notices.filter((n) => (n.level === "urgent" || n.level === "check") && !told.current.has(n.id));
    if (!greeted.current) {
      greeted.current = true;
      important.forEach((n) => told.current.add(n.id));
      setWave((w) => w + 1);
      // Once the wave has finished, a little clap when there is nothing to worry
      // about — a cheerful "all good today" welcome. Skipped for notices.
      if (!important.length) {
        setTimeout(() => { if (active.current) setClap((c) => c + 1); }, 3800);
      }
      const lines = [T.hello[L](name), ...(important.length ? important.slice(0, 2).map((n) => n.text) : [T.allGood[L]])];
      say(lines.join(" "), important.some((n) => n.level === "urgent") ? "sad" : "happy");
      return;
    }
    if (important.length && phase !== "thinking" && !isSpeaking()) {
      important.forEach((n) => told.current.add(n.id));
      say(important[0].text, important[0].level === "urgent" ? "sad" : "surprised");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watch, ready]);

  /* ---------- switching between call and chat ---------- */
  useEffect(() => {
    if (mode === "call") {
      handsFree.current = true;
      silent.current = 0;
      setPaused(false);
      if (!micOk) return;
      // before the greeting, the greeting itself starts the listening when it finishes
      if (greeted.current && !isSpeaking()) say(T.imHere[L], "happy", false);
    } else {
      handsFree.current = false;
      setPaused(false);
      if (phase === "listening") { gen.current++; rec.current?.abort(); setPhase("idle"); setInterim(""); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const setMode = (m: Mode) => setParams({ mode: m }, { replace: true });

  /** Kumarn says a fixed line (greeting, notice). It is added to the chat as well. */
  function say(text: string, m: Mood, record = true) {
    const g = ++gen.current;
    if (record) push({ role: "assistant", content: text, notice: true });
    setMood(m);
    if (!voiceOn()) {
      setPhase("idle");
      setTimeout(() => { if (gen.current === g) setMood("relaxed"); }, 2500);
      return;
    }
    rec.current?.abort();
    setPhase("speaking");
    robot("happy");
    speak(text, L, () => { if (gen.current === g) afterSpeaking(g); });
  }

  function afterSpeaking(g: number) {
    if (gen.current !== g || !active.current) return;
    setMood("relaxed");
    robot("neutral");
    if (handsFree.current && !mutedRef.current && micOk) setTimeout(() => { if (gen.current === g) listenTurn(); }, 250);
    else setPhase("idle");
  }

  /* ---------- listening ---------- */
  function listenTurn() {
    if (!active.current || !micOk) return;
    const g = ++gen.current;
    stopSpeaking();
    setPaused(false);
    setPhase("listening");
    setMood("relaxed");
    setInterim("");
    rec.current = listen(
      L,
      (txt) => { if (gen.current === g) { silent.current = 0; setInterim(""); ask(txt); } },
      (got, err) => {
        if (gen.current !== g || !active.current || got) return;
        setInterim("");
        if (err === "not-allowed" || err === "service-not-allowed" || err === "unsupported") { handsFree.current = false; setPhase("idle"); return; }
        if (!handsFree.current) { setPhase("idle"); return; } // chat: one turn only
        silent.current += 1;
        if (silent.current >= 5) { setPaused(true); setPhase("idle"); return; } // nobody is talking
        setTimeout(() => { if (gen.current === g) listenTurn(); }, 250);
      },
      (t) => { if (gen.current === g) setInterim(t); }
    );
  }

  /** Tap the avatar (call) or the mic (chat): stop Kumarn and listen, or stop listening. */
  function interrupt() {
    if (!micOk) return;
    if (phase === "listening" && mode === "chat") { gen.current++; rec.current?.abort(); setPhase("idle"); setInterim(""); return; }
    ac.current?.abort();
    silent.current = 0;
    if (mode === "call") { mutedRef.current = false; setMuted(false); }
    listenTurn();
  }

  function toggleMute() {
    mutedRef.current = !mutedRef.current;
    setMuted(mutedRef.current);
    if (mutedRef.current) { gen.current++; rec.current?.abort(); setInterim(""); if (phase === "listening") setPhase("idle"); }
    else interrupt();
  }

  /* ---------- asking the AI ---------- */
  async function ask(raw: string) {
    const text = raw.trim();
    if (!text) return;
    const urgentWords = looksLikeEmergency(text);
    if (urgentWords) setEmergency(true);
    if (PLAYFUL.test(text)) setLaugh((v) => v + 1);
    const g = ++gen.current;
    rec.current?.abort();
    stopSpeaking();
    setPhase("thinking");
    setMood(urgentWords ? "sad" : "neutral");
    push({ role: "user", content: text });
    const history = msgsRef.current.filter((m) => !m.notice && m.content).slice(-16).map(({ role, content }) => ({ role, content }));
    const at = push({ role: "assistant", content: "" });

    const w = await watchResident(L).catch(() => null); // fresh status for this answer
    if (w) setWatch(w);
    if (gen.current !== g) return;

    ac.current = new AbortController();
    const speaking = voiceOn();
    let full = "", buffer = "", pending = 0, done = false;
    const finishIfDone = () => { if (done && pending === 0) afterSpeaking(g); };
    const enqueue = (chunk: string, last = false) => {
      const c = cleanForSpeech(tidyReply(chunk, L));
      if (!c) return;
      pending++;
      if (gen.current === g) { setPhase("speaking"); setMood(urgentWords ? "sad" : "happy"); robot("happy"); }
      speakChunk(c, L, () => { if (gen.current !== g) return; pending--; finishIfDone(); }, last);
    };
    const flush = (final: boolean) => {
      const pieces: string[] = [];
      for (;;) {
        const cut = speechCut(buffer);
        if (cut <= 0) break;
        pieces.push(buffer.slice(0, cut));
        buffer = buffer.slice(cut);
      }
      if (final && buffer.trim()) { pieces.push(buffer); buffer = ""; }
      // Only the very last piece settles the body back to rest, so he keeps
      // gesturing naturally through a long answer.
      pieces.forEach((p, i) => enqueue(p, final && i === pieces.length - 1));
      return pieces.length;
    };
    try {
      await streamChat(
        { messages: history, provider, lang: L, persona: "kumarn", context: w?.summary },
        (d) => {
          if (gen.current !== g) return;
          full += d;
          update(at, tidyReply(readableReply(full), L));
          if (speaking) { buffer += d; flush(false); } else setMood("happy");
        },
        ac.current.signal
      );
    } catch {
      if (gen.current !== g) { if (full) update(at, tidyReply(readableReply(full), L)); return; } // interrupted: keep what was said
      if (!full) { full = T.error[L]; buffer = full; }
    }
    if (gen.current !== g) return;
    full = tidyReply(readableReply(full), L);
    update(at, full);
    if (urgentWords) push({ role: "assistant", content: T.help[L], notice: true });
    if (!speaking) {
      setPhase("idle");
      setTimeout(() => { if (gen.current === g) setMood("relaxed"); }, 2500);
      return;
    }
    const added = flush(true);
    if (!added && pending > 0) markSpeechTail(); // the last sentence was already sent while streaming
    done = true;
    if (pending === 0) afterSpeaking(g);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const v = typed;
    setTyped("");
    ask(v);
  }

  /* ---------- view ---------- */
  const notices = watch?.notices ?? [];
  const attention = attentionCount(watch);
  const lastUser = [...msgs].reverse().find((m) => m.role === "user");
  const lastAi = [...msgs].reverse().find((m) => m.role === "assistant" && m.content);
  const status =
    muted ? T.muted[L]
    : paused ? T.paused[L]
    : phase === "listening" ? T.listening[L]
    : phase === "thinking" ? T.thinking[L]
    : phase === "speaking" ? T.speaking[L]
    : "";

  return (
    <div className={`kumarn ${mode}`}>
      <div className="kumarn-top">
        <button className="icon-btn light" onClick={() => nav(-1)} aria-label="Back"><Icon name="back" /></button>
        <div className="kumarn-name">
          <span className="kn-face"><Icon name="kumarn" size={30} /></span>
          <span className="kn-title"><b>{T.title[L]}</b><small>{T.sub[L]}</small></span>
        </div>
        <div className="kn-seg" role="tablist">
          <button role="tab" aria-selected={mode === "call"} className={mode === "call" ? "on" : ""} onClick={() => setMode("call")}><Icon name="phone" size={20} /> {T.call[L]}</button>
          <button role="tab" aria-selected={mode === "chat"} className={mode === "chat" ? "on" : ""} onClick={() => setMode("chat")}><Icon name="chat" size={20} /> {T.chat[L]}</button>
        </div>
        <Link to="/sos" className="kn-sos"><button className="danger small"><Icon name="alert" size={18} /> SOS</button></Link>
      </div>

      <div className="kumarn-main">
        <div className={`kumarn-avatar ${phase}`} onClick={mode === "call" ? interrupt : undefined}>
          <KumarnAvatar url={MODEL_URL} mood={mood} listening={phase === "listening"} wave={wave} laugh={laugh} clap={clap} onLoaded={() => setReady(true)} />
          {mode === "call" && (status || lastAi || interim) && (
            <div className="kumarn-caps">
              {status && <span className={`kn-status ${phase}`}>{status}</span>}
              {(interim || (phase !== "speaking" && lastUser)) && <p className="you">{interim || lastUser?.content}</p>}
              {lastAi && <p className="ai" ref={(el) => { if (el) el.scrollTop = el.scrollHeight; }}>{lastAi.content}</p>}
            </div>
          )}
        </div>

        <aside className="kumarn-side">
          {emergency && (
            <Link to="/sos" className="kn-alert"><Icon name="alert" size={22} /> {T.help[L]}</Link>
          )}
          <details key={mode} className="kn-box" open={mode === "call" && attention > 0}>
            <summary><Icon name="sparkle" size={18} /> {T.noticed[L]} {attention > 0 && <b className="kn-count">{attention}</b>}</summary>
            {notices.length === 0 && <p className="kn-empty">{T.nothing[L]}</p>}
            <ul className="kn-list">
              {notices.map((n) => (
                <li key={n.id} className={`kn ${n.level}`}>
                  {n.to ? <Link to={n.to}>{n.text}<Icon name="arrow" size={18} /></Link> : <span>{n.text}</span>}
                </li>
              ))}
            </ul>
          </details>
          {mode === "chat" && (
            <div className="kn-msgs" aria-live="polite">
              {msgs.map((m, i) => (
                <div key={i} className={`kn-msg ${m.role}${m.notice ? " kn-notice" : ""}`}>
                  {m.role === "assistant" && <span className="kn-av"><Icon name="kumarn" size={22} /></span>}
                  <div className="kn-bubble">
                    {m.content || <span className="kn-dots"><i /><i /><i /></span>}
                    {m.role === "assistant" && m.content && (
                      <button className="kn-listen" onClick={() => { gen.current++; speak(m.content, L); }} aria-label={T.listen[L]}><Icon name="volume" size={16} /> {T.listen[L]}</button>
                    )}
                  </div>
                </div>
              ))}
              {interim && <div className="kn-msg user"><div className="kn-bubble interim">{interim}</div></div>}
              <div ref={listEnd} />
            </div>
          )}
          <div className="kn-chips">
            {T.chips[L].map((c) => <button key={c} className="small" onClick={() => ask(c)}>{c}</button>)}
          </div>
        </aside>
      </div>

      <div className="kumarn-bottom">
        {mode === "call" ? (
          micOk ? (
            <div className="kn-callbar">
              <button className={`kn-round${muted ? " on" : ""}`} onClick={toggleMute} aria-label={muted ? T.unmute[L] : T.mute[L]}>
                <Icon name={muted ? "micOff" : "mic"} size={30} /><small>{muted ? T.unmute[L] : T.mute[L]}</small>
              </button>
              <button className="kn-round end" onClick={() => nav("/home")} aria-label={T.endCall[L]}>
                <Icon name="phone" size={34} /><small>{T.endCall[L]}</small>
              </button>
              <button className="kn-round" onClick={() => setMode("chat")} aria-label={T.toChat[L]}>
                <Icon name="chat" size={30} /><small>{T.toChat[L]}</small>
              </button>
            </div>
          ) : <p className="kn-nomic">{T.noMic[L]}</p>
        ) : (
          <>
            <form className="kumarn-type" onSubmit={submit}>
              {micOk && (
                <button type="button" className={`kn-mic ${phase === "listening" ? "on" : ""}`} onClick={interrupt} aria-label={T.dictate[L]} title={T.dictate[L]}>
                  <Icon name={phase === "listening" ? "stop" : "mic"} size={24} />
                </button>
              )}
              <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={T.type[L]} aria-label={T.type[L]} />
              <button className="primary kn-send" type="submit" aria-label="Send" disabled={!typed.trim()}><Icon name="send" size={22} /></button>
            </form>
            <label className="kn-aloud">
              <input type="checkbox" checked={autoSpeak} onChange={(e) => { set({ autoSpeak: e.target.checked }); if (!e.target.checked) stopSpeaking(); }} />
              <Icon name="volume" size={18} /> {T.readAloud[L]}
            </label>
          </>
        )}
        <small className="kn-credit">{T.credit[L]}</small>
      </div>
    </div>
  );
}
