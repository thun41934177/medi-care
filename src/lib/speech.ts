import type { Lang } from "../i18n";

const LOCALE: Record<Lang, string> = { en: "en-US", th: "th-TH" };
const synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;

/* ---------------- voices ---------------- */
let cache: SpeechSynthesisVoice[] = [];
const listeners = new Set<() => void>();
function loadVoices() {
  cache = synth?.getVoices() ?? [];
  listeners.forEach((l) => l());
  return cache;
}
if (synth) {
  loadVoices();
  synth.addEventListener?.("voiceschanged", loadVoices);
}
/** Call cb when the device finishes loading its voices. Returns an unsubscribe function. */
export function onVoicesChanged(cb: () => void) { listeners.add(cb); return () => { listeners.delete(cb); }; }

const norm = (s: string) => s.toLowerCase().replace("_", "-");
export function voicesFor(lang: Lang): SpeechSynthesisVoice[] {
  const all = cache.length ? cache : (cache = synth?.getVoices() ?? []); // read silently: notifying here re-renders callers forever
  return all.filter((v) => norm(v.lang).startsWith(lang));
}

const NATURAL = /premium|enhanced|neural|natural|siri|google|online|wavenet/i;
const ROBOTIC = /compact|novelty|eloquence|whisper|zarvox|trinoids|cellos|bells|boing|bubbles|deranged|good news|hysterical|pipe organ|bad news|albert|junior|ralph|fred|bruce|kathy|organ/i;
const FAVORITES: Record<Lang, string[]> = {
  // Kumarn is a teenage boy: prefer a young male device voice over the usual female defaults.
  en: ["Guy", "Andrew", "Brian", "Daniel", "Alex", "Google UK English Male", "Google US English", "Samantha"],
  th: ["Niwat", "Kanya", "Narisa", "Premwadee", "Google ไทย"],
};
function score(v: SpeechSynthesisVoice, lang: Lang) {
  let s = 0;
  if (NATURAL.test(v.name)) s += 10;
  if (/premium/i.test(v.name)) s += 5;
  if (ROBOTIC.test(v.name)) s -= 30;
  const fav = FAVORITES[lang].findIndex((n) => v.name.includes(n));
  if (fav >= 0) s += 8 - Math.min(fav, 7);
  if (norm(v.lang) === (lang === "en" ? "en-us" : "th-th")) s += 2;
  return s;
}

const key = (lang: Lang) => `voice-${lang}`;
export const getVoicePref = (lang: Lang) => { try { return localStorage.getItem(key(lang)) || ""; } catch { return ""; } };
export const setVoicePref = (lang: Lang, uri: string) => { try { uri ? localStorage.setItem(key(lang), uri) : localStorage.removeItem(key(lang)); } catch { /* ignore */ } };
export const getRate = () => { try { return Number(localStorage.getItem("voice-rate")) || 0.92; } catch { return 0.92; } };
export const setRate = (r: number) => { try { localStorage.setItem("voice-rate", String(r)); } catch { /* ignore */ } };

export function pickVoice(lang: Lang): SpeechSynthesisVoice | null {
  const vs = voicesFor(lang);
  const pref = getVoicePref(lang);
  const chosen = pref ? vs.find((v) => v.voiceURI === pref) : undefined;
  return chosen ?? [...vs].sort((a, b) => score(b, lang) - score(a, lang))[0] ?? null;
}

/* ---------------- mouth level (drives lip-sync) ---------------- */
// When the computer voice plays through <audio>, a WebAudio analyser measures the real
// loudness of the voice. The browser voice cannot be measured, so its word boundaries
// (onboundary) are turned into small open/close pulses instead.
let actx: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let wave: Uint8Array<ArrayBuffer> | null = null;
let pulseAt = 0, pulseDur = 0, pulseAmp = 0, lastBoundary = 0;

// Timing of the voice that is playing now, so the avatar can settle back to its
// resting pose just before the end of the sentence instead of snapping there.
let audibleUntil = 0;   // performance.now() when the current piece should finish
let audibleSpan = 0;    // how long the current piece lasts (ms)
let lastSoundAt = -1e9; // last moment something was actually spoken

function initAnalyser() {
  if (!audio || analyser) return;
  const Ctor = window.AudioContext || (window as any).webkitAudioContext;
  if (!Ctor) return;
  try {
    actx = new Ctor();
    analyser = actx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.3;
    wave = new Uint8Array(analyser.fftSize);
    actx.createMediaElementSource(audio).connect(analyser);
    analyser.connect(actx.destination);
  } catch { analyser = null; }
}
function wakeAudio() { initAnalyser(); actx?.resume?.().catch(() => { /* ignore */ }); }

/** 0…1 loudness of the voice that is playing right now (smooth, never negative). */
export function getSpeechLevel(): number {
  const now = typeof performance !== "undefined" ? performance.now() : 0;
  if (audio && !audio.paused && !audio.ended && analyser && wave) {
    if (actx?.state === "suspended") actx.resume().catch(() => { /* ignore */ });
    analyser.getByteTimeDomainData(wave);
    let sum = 0;
    for (let i = 0; i < wave.length; i += 2) { const x = (wave[i] - 128) / 128; sum += x * x; }
    const rms = Math.sqrt(sum / (wave.length / 2));
    return Math.min(1, rms * 6.5);
  }
  if (!synth?.speaking) return 0;
  const since = now - pulseAt;
  let level = 0;
  if (pulseDur > 0 && since >= 0 && since < pulseDur) {
    level = Math.sin((since / pulseDur) * Math.PI) * pulseAmp; // one soft open–close per word
  }
  if (now - lastBoundary > 650) { // some voices report no boundaries: keep the mouth gently alive
    level = Math.max(level, 0.085 + 0.055 * Math.sin(now * 0.011));
  }
  return Math.min(1, level);
}

/** Rough length of a spoken piece in milliseconds (used when the device does not report a duration). */
function estimateMs(text: string, lang: Lang) {
  const chars = text.replace(/\s+/g, "").length;
  const per = lang === "th" ? 92 : 58; // Thai writes fewer, longer syllables
  return Math.max(600, (chars * per) / Math.max(0.5, getRate()));
}

/** Marks the piece that is about to play. `lang` and `text` are only needed for the estimate. */
function markPiece(text: string, lang: Lang) {
  const now = performance.now();
  audibleSpan = estimateMs(text, lang);
  audibleUntil = now + audibleSpan;
  lastSoundAt = now;
}

// True while playing the last piece of a reply. The avatar only settles back to its
// resting pose for this piece, so it keeps gesturing through the middle of a long answer.
let finalPiece = true;
let tailKnown = false; // the reply has finished streaming, so the piece playing now is the last
export const isFinalSpeechPiece = () => finalPiece;
function markFinal(final: boolean) { finalPiece = final || tailKnown; }
/** The reply has no more text coming, so whatever is playing now is the last piece. */
export function markSpeechTail() { tailKnown = true; finalPiece = true; }

function utter(text: string, lang: Lang) {
  const u = new SpeechSynthesisUtterance(text);
  const v = pickVoice(lang);
  u.lang = v?.lang || LOCALE[lang];
  if (v) u.voice = v;
  u.rate = getRate();
  u.pitch = 1;
  u.volume = 1;
  u.onboundary = (e: SpeechSynthesisEvent) => {
    pulseAt = performance.now();
    const chars = e.charLength || (e.name?.length ?? 4) || 4;
    pulseDur = Math.min(300, 90 + chars * 24);
    pulseAmp = Math.min(0.85, 0.42 + chars * 0.02 + Math.random() * 0.14);
    lastBoundary = pulseAt;
    // keep the "time left" estimate in step with the words actually being said
    const at = Math.max(0, e.charIndex || 0);
    const left = text.slice(Math.min(text.length, at + chars));
    audibleUntil = pulseAt + estimateMs(left, lang);
    lastSoundAt = pulseAt;
  };
  return u;
}

/* iPad/Safari only allow speech after a tap: "unlock" it silently on the first touch */
if (synth && typeof window !== "undefined") {
  const unlock = () => {
    try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; synth.speak(u); } catch { /* ignore */ }
    window.removeEventListener("pointerdown", unlock);
  };
  window.addEventListener("pointerdown", unlock);
}

/* ---------------- computer voice (server) ---------------- */
type Engine = "auto" | "server" | "browser";
export const getEngine = (): Engine => { try { return (localStorage.getItem("voice-engine") as Engine) || "auto"; } catch { return "auto"; } };
export const setEngine = (e: Engine) => { try { localStorage.setItem("voice-engine", e); } catch { /* ignore */ } };

export interface ServerVoices {
  available: boolean;
  engine?: "botnoi" | "edge" | "local";
  engines?: { th: "botnoi" | "edge" | "local" | null; en: "botnoi" | "edge" | "local" | null };
  voices: { th: string | null; en: string | null };
}
let serverInfo: ServerVoices | null = null;
let serverDownUntil = 0; // a short cooldown instead of switching the good voice off for the whole session
const serverListeners = new Set<() => void>();
/** Call cb when the server voice list arrives or changes. Returns an unsubscribe function. */
export function onServerVoices(cb: () => void) { serverListeners.add(cb); return () => { serverListeners.delete(cb); }; }
fetch("/api/tts/status").then((r) => r.json()).then((d) => { serverInfo = d; serverListeners.forEach((l) => l()); }).catch(() => { /* no server voice */ });
export const getServerVoices = () => serverInfo;

/** Use the computer's voice (Botnoi or Microsoft neural) when it covers the language — it is the same warm young voice everywhere. */
function useServer(lang: Lang) {
  if (Date.now() < serverDownUntil) return false;
  if (!serverInfo) return true; // the voice service lives on the same server as the app; its status is still loading
  if (!serverInfo.available || !serverInfo.voices[lang]) return false;
  const e = getEngine();
  if (e === "server") return true;
  if (e === "browser") return false;
  return !!serverInfo.engines?.[lang] || lang === "th" || voicesFor(lang).length === 0;
}

const audio = typeof Audio !== "undefined" ? new Audio() : null;
let stopCurrent: (() => void) | null = null;
let autoplayBlocked = false; // the browser asked for a tap before it will play sound
/** The voice service failed; try the device voice for a moment, then come back to it. */
function serverFailed() { serverDownUntil = Date.now() + 10_000; }

// iPad/Safari: unlock audio playback with the first tap
if (audio && typeof window !== "undefined") {
  const unlockAudio = () => {
    audio.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
    audio.play().catch(() => { /* ignore */ });
    wakeAudio();
    window.removeEventListener("pointerdown", unlockAudio);
  };
  window.addEventListener("pointerdown", unlockAudio);
}

async function fetchAudio(text: string, lang: Lang): Promise<string> {
  const r = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, lang, rate: getRate() }) });
  if (!r.ok) throw new Error("tts failed");
  return URL.createObjectURL(await r.blob());
}

/** Plays one audio URL. Resolves true when it finished, false when it was stopped or failed. */
function playUrl(url: string, lang: Lang, text: string, final: boolean): Promise<boolean> {
  return new Promise((resolve) => {
    if (!audio) return resolve(false);
    wakeAudio();
    markPiece(text, lang); // a sane estimate until the file reports its real length
    markFinal(final);
    const readLength = () => {
      autoplayBlocked = false; // sound really is playing now
      if (!Number.isFinite(audio!.duration) || audio!.duration <= 0) return;
      const rate = audio!.playbackRate || 1;
      audibleSpan = (audio!.duration * 1000) / rate;
      audibleUntil = performance.now() + ((audio!.duration - audio!.currentTime) * 1000) / rate;
    };
    const done = (ok: boolean) => {
      audio!.onended = null; audio!.onerror = null; audio!.onloadedmetadata = null; audio!.onplay = null;
      audio!.pause();
      audibleUntil = 0;
      lastSoundAt = performance.now();
      stopCurrent = null;
      // Detach the dead blob before freeing it, otherwise the browser reports a
      // spurious "file not found" when it re-reads the element's source.
      if (/^blob:/.test(audio!.src)) audio!.removeAttribute("src");
      audio!.load();
      URL.revokeObjectURL(url);
      resolve(ok);
    };
    stopCurrent = () => { audio!.pause(); done(false); };
    audio.onloadedmetadata = readLength;
    audio.onplay = readLength;
    audio.onended = () => done(true);
    audio.onerror = () => done(false);
    audio.src = url;
    audio.playbackRate = 1;
    audio.play().catch((err) => {
      // Chrome blocks sound until the first tap; that is not a broken voice service
      if ((err as DOMException)?.name === "NotAllowedError") autoplayBlocked = true;
      done(false);
    });
  });
}

/* ---------------- speaking ---------------- */
/** Removes markdown, emoji and mixed Thai endings so the voice does not read symbols aloud. */
export const cleanForSpeech = (s: string) =>
  s.replace(/[*_`#>~]+/g, "")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/(?:ครับ|คับ)\s*\/\s*(ค่ะ|คะ)/g, "$1")
    .replace(/(ค่ะ|คะ)\s*\/\s*(?:ครับ|คับ)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

/** The chat bubble version of a reply: sound tags and pause marks are left out, only words remain. */
export const readableReply = (s: string) =>
  s.replace(/\[\s*delay\s*\{\s*\d+(?:\.\d+)?\s*\}\s*\]/gi, " ")
    .replace(/delay\s*\{\s*\d+(?:\.\d+)?\s*\}/gi, " ")
    .replace(/\[[^\]\n]{1,16}\]/g, " ")
    .replace(/delay\s*\{[^}\n]*$/gi, "")   // a pause or tag still arriving from the stream
    .replace(/\[[^\]\n]*$/g, "")
    .replace(/\s+([,.!?…])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

/** How deep inside a [sound tag] or delay{pause} we are at index `end`. */
function tagDepth(s: string, end: number): number {
  let d = 0;
  for (let i = 0; i < end; i++) {
    const ch = s[i];
    if (ch === "[" || ch === "{") d++;
    else if ((ch === "]" || ch === "}") && d > 0) d--;
  }
  return d;
}

// Thai vowels and tone marks attach to the letter before them, and the vowels เ แ โ ใ ไ
// are written before the consonant they belong to. Cutting there makes the voice read a
// broken syllable, which is the main "weird Thai" sound on long sentences.
const TH_ATTACH = /[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/;
const TH_LEAD = /[\u0e40-\u0e44]/;
function thaiSafeCut(s: string, cut: number): number {
  let i = Math.max(0, Math.min(cut, s.length));
  while (i < s.length && TH_ATTACH.test(s[i])) i++;
  while (i > 0 && TH_LEAD.test(s[i - 1])) i--;
  return i;
}

/**
 * Where the first complete sentence ends in a reply that is still streaming, or 0 when it needs more text.
 * Punctuation inside [sound tags] and delay{pauses} never splits them, so the voice always gets whole tags.
 */
export function speechCut(s: string, max = 260): number {
  for (let i = 0; i < s.length && i < max; i++) {
    if (!/[.!?。！？]/.test(s[i]) || tagDepth(s, i) > 0) continue;
    let j = i + 1;
    while (j < s.length && /[.!?。！？]/.test(s[j])) j++;
    if (j >= s.length || /\s/.test(s[j])) return thaiSafeCut(s, j);
  }
  if (s.length > 150) {                // long enough that waiting for a full stop would delay the voice
    for (let i = Math.min(s.length - 1, max); i > 60; i--) {
      if (s[i] === " " && tagDepth(s, i) === 0) return thaiSafeCut(s, i + 1);
    }
  }
  return 0;
}

/** Splits long text into short pieces (browsers cut off long utterances, the server caps at 800 letters). */
function splitForSpeech(text: string, max = 170): string[] {
  const out: string[] = [];
  let rest = text.trim();
  while (rest) {
    if (rest.length <= max) { out.push(rest); break; }
    let cut = speechCut(rest, max);
    if (cut <= 0) {
      let k = rest.lastIndexOf(" ", max);
      while (k > 0 && tagDepth(rest, k) > 0) k = rest.lastIndexOf(" ", k - 1);
      cut = k > 0 ? k + 1 : max;
      while (cut < rest.length && tagDepth(rest, cut) > 0) cut++; // never leave half a tag behind
      cut = thaiSafeCut(rest, cut);
    } else {
      cut = thaiSafeCut(rest, cut);
    }
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut);
  }
  return out.filter(Boolean);
}

let token = 0;
let queue: Promise<unknown> = Promise.resolve();
export const isSpeaking = () =>
  !!synth?.speaking ||
  (!!audio && !audio.paused && !audio.ended) ||
  performance.now() - lastSoundAt < 300; // bridges the tiny gap between spoken chunks

/** Seconds left in the piece that is playing now (0 when he is quiet). */
export function getSpeechRemaining(): number {
  if (!isSpeaking()) return 0;
  return Math.max(0, (audibleUntil - performance.now()) / 1000);
}

/** Rough length in seconds of the piece that is playing now. */
export function getSpeechDuration(): number {
  return Math.max(0, audibleSpan / 1000);
}

export function stopSpeaking() {
  token++;
  synth?.cancel();
  stopCurrent?.();
  pulseDur = 0;
  pulseAmp = 0;
  lastBoundary = 0;
  audibleUntil = 0;
  audibleSpan = 0;
  lastSoundAt = -1e9;
  finalPiece = true;
  tailKnown = false;
}

/** Speaks the text (replacing anything already speaking). onDone runs after the last word, not when interrupted. */
export function speak(text: string, lang: Lang, onDone?: () => void) {
  const clean = cleanForSpeech(text);
  if (!clean) { onDone?.(); return; }
  const my = ++token;
  synth?.cancel();
  stopCurrent?.();
  tailKnown = false;
  const server = useServer(lang);
  const chunks = splitForSpeech(clean, server ? 600 : 170);

  const browser = () => {
    if (!synth) { onDone?.(); return; }
    const next = (i: number) => {
      if (my !== token) return;
      if (i >= chunks.length) { onDone?.(); return; }
      lastBoundary = performance.now(); // grace period before the fallback rhythm
      const u = utter(chunks[i], lang);
      markPiece(chunks[i], lang);
      markFinal(i === chunks.length - 1);
      u.onend = () => { lastSoundAt = performance.now(); audibleUntil = 0; next(i + 1); };
      u.onerror = (e) => { if (e.error === "interrupted" || e.error === "canceled") return; next(i + 1); };
      synth.speak(u);
    };
    setTimeout(() => next(0), 60); // lets cancel() finish (Chrome drops speech started right after cancel)
  };

  if (!server) return browser();

  (async () => {
    let pending = fetchAudio(chunks[0], lang);
    for (let i = 0; i < chunks.length; i++) {
      const upcoming = i + 1 < chunks.length ? fetchAudio(chunks[i + 1], lang) : null; // prepare the next piece while this one plays
      let url: string;
      try { url = await pending; } catch { serverFailed(); if (my === token) browser(); return; }
      if (my !== token) { URL.revokeObjectURL(url); return; }
      const ok = await playUrl(url, lang, chunks[i], i === chunks.length - 1);
      if (my !== token) return;
      if (!ok) { if (!autoplayBlocked) serverFailed(); browser(); return; }
      pending = upcoming ?? pending;
    }
    if (my === token) onDone?.();
  })();
}

/** Speaks one chunk with the device voice (used when the server voice is unavailable). */
function browserChunk(text: string, lang: Lang, onDone: () => void, final: boolean) {
  if (!synth) { onDone(); return; }
  const pieces = splitForSpeech(text, 170);
  const next = (i: number) => {
    if (i >= pieces.length) { onDone(); return; }
    const u = utter(pieces[i], lang);
    markPiece(pieces[i], lang);
    markFinal(final && i === pieces.length - 1);
    u.onend = () => { lastSoundAt = performance.now(); audibleUntil = 0; next(i + 1); };
    u.onerror = (e) => { if ((e as SpeechSynthesisErrorEvent).error === "interrupted" || (e as SpeechSynthesisErrorEvent).error === "canceled") return; next(i + 1); };
    synth.speak(u);
  };
  next(0);
}

/** Speaks one chunk WITHOUT cutting off what is already speaking (chunks queue up). */
export function speakChunk(text: string, lang: Lang, onDone: () => void, final = false) {
  if (useServer(lang)) {
    const gen = token;
    const ready = fetchAudio(text, lang).catch(() => null);
    queue = queue.then(async () => {
      const url = await ready;
      if (gen !== token) { if (url) URL.revokeObjectURL(url); return; }
      if (!url) { serverFailed(); if (gen === token) browserChunk(text, lang, onDone, final); return; }
      const ok = await playUrl(url, lang, text, final);
      if (gen !== token) return;
      if (!ok) {
        if (!autoplayBlocked) serverFailed();
        browserChunk(text, lang, onDone, final); // don't lose a sentence to a voice glitch
        return;
      }
      onDone();
    });
    return;
  }
  browserChunk(text, lang, onDone, final);
}

/* ---------------- listening ---------------- */
export const canListen = () => !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

/** Starts one listening turn. Returns the recognizer so it can be aborted. onEnd(gotText, error). */
export function listen(lang: Lang, onText: (t: string) => void, onEnd: (gotText: boolean, error?: string) => void, onInterim?: (t: string) => void) {
  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!SR) { onEnd(false, "unsupported"); return null; }
  const r = new SR();
  let got = false, err: string | undefined, finished = false;
  const finish = () => { if (!finished) { finished = true; onEnd(got, err); } };
  r.lang = LOCALE[lang];
  r.interimResults = !!onInterim;
  r.continuous = false;
  r.onresult = (e: any) => {
    const res = e.results[e.results.length - 1];
    if (res.isFinal) { got = true; onText(res[0].transcript); }
    else onInterim?.(res[0].transcript);
  };
  r.onerror = (e: any) => { err = e.error; };
  r.onend = finish;
  try { r.start(); } catch { finish(); }
  return r as { abort: () => void };
}

const EMERGENCY = /\b(help|fell|fallen|fall down|chest pain|can't breathe|cannot breathe|emergency|bleeding)\b|ช่วยด้วย|ล้ม|เจ็บหน้าอก|หายใจไม่ออก|เลือดออก/i;
export const looksLikeEmergency = (t: string) => EMERGENCY.test(t);
