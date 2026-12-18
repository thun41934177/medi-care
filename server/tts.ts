import { execFile, spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

/**
 * Kumarn's voice, in Thai and English.
 *
 * Engines, best first:
 *  1. Botnoi Voice V4 (Thai only) when BOTNOI_TOKEN is set — supports [laughter] tags and delay{1} pauses.
 *  2. Microsoft neural voices through Edge Read Aloud — free, no key, very natural Thai and English.
 *  3. The server computer's own voices (macOS `say` / Linux `espeak-ng`) as an offline last resort.
 *
 * Audio tags are kept for Botnoi and turned into real interjections/pauses for the other engines,
 * so the person always hears something natural even without a Botnoi key.
 */

export type VoiceEngine = "botnoi" | "edge" | "local";
export interface SpeechFile { file: string; mime: string; engine: VoiceEngine }

const CACHE = path.join(os.tmpdir(), "medicare-tts");
fs.mkdirSync(CACHE, { recursive: true });

/** A private temp name per write, so two requests for the same line cannot corrupt each other. */
const tmpName = (out: string) => `${out}.${crypto.randomBytes(4).toString("hex")}.tmp`;

/* ---------------- offline voices (macOS / Linux) ---------------- */
interface SayVoice { name: string; locale: string }

const isMac = process.platform === "darwin";
let voices: SayVoice[] = [];
let espeak = false;

const ready = new Promise<void>((resolve) => {
  if (isMac) {
    execFile("say", ["-v", "?"], (err, out) => {
      if (!err) {
        voices = out.split("\n").flatMap((l) => {
          const m = l.match(/^(.*?)\s+([a-z]{2}_[A-Z]{2})\s+#/);
          return m ? [{ name: m[1].trim(), locale: m[2] }] : [];
        });
      }
      resolve();
    });
  } else {
    execFile("espeak-ng", ["--version"], (err) => { espeak = !err; resolve(); });
  }
});

const EN_FAVORITES = ["Ava", "Allison", "Samantha", "Susan", "Serena", "Karen", "Moira", "Daniel"];
const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|kathy|ralph|bruce/i;

function localVoice(lang: "th" | "en"): string | null {
  if (espeak) return lang === "th" ? "th" : "en-us";
  if (lang === "th") return voices.find((v) => v.locale === "th_TH")?.name ?? null;
  const en = voices.filter((v) => v.locale.startsWith("en_") && !NOVELTY.test(v.name));
  for (const fav of EN_FAVORITES) {
    const v = en.find((x) => x.name.startsWith(fav));
    if (v) return v.name;
  }
  return en[0]?.name ?? null;
}
const localAvailable = () => espeak || voices.length > 0;

/* ---------------- Microsoft Edge neural voices ---------------- */
const edgeVoice = (lang: "th" | "en") =>
  (lang === "th"
    ? process.env.KUMARN_VOICE_TH || "th-TH-NiwatNeural"
    : process.env.KUMARN_VOICE_EN || "en-US-BrianNeural");
// Niwat is an adult Thai male. The lift is tuned by measurement so his median pitch
// (~142 Hz at +14 Hz) sits close to the English Brian (~151 Hz): the same young man,
// without the strained, childlike timbre of a very large shift.
const edgePitch = (lang: "th" | "en") =>
  process.env[lang === "th" ? "KUMARN_PITCH_TH" : "KUMARN_PITCH_EN"] || (lang === "th" ? "+14Hz" : "+0Hz");

let edgeOk: boolean | null = null;
let edgeCheckedAt = 0;
let edgeProbe: Promise<boolean> | null = null;

/** True when the free Edge neural service answers. Cached for 10 minutes so speech stays fast. */
async function probeEdge(force = false): Promise<boolean> {
  if (!force && edgeOk !== null && Date.now() - edgeCheckedAt < 10 * 60_000) return edgeOk;
  if (edgeProbe) return edgeProbe;
  const probe = (async () => {
    const tts = new MsEdgeTTS({ connectionTimeoutMs: 6000, synthesisTimeoutMs: 15_000 });
    try {
      const list = await Promise.race([
        tts.getVoices(),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("edge probe timeout")), 6000)),
      ]);
      edgeOk = Array.isArray(list) && list.length > 0;
    } catch {
      edgeOk = false;
    } finally {
      try { tts.close(); } catch { /* ignore */ }
      edgeCheckedAt = Date.now();
    }
    return edgeOk;
  })();
  edgeProbe = probe;
  try { return await probe; } finally { edgeProbe = null; }
}

/* ---------------- audio tags ---------------- */
const KNOWN_TAGS = [
  "laughter", "wah", "ah!", "oh!", "yo", "hmph",
  "mm", "mhm", "ah?", "oh?", "eh?", "hm?",
  "sigh", "breath", "exhale", "sniff", "cough", "sneeze", "speak", "struggle", "sleep",
] as const;

/** How a Botnoi-only tag sounds on the other engines (kept as real words, not read as symbols). */
const TAG_WORDS: Record<"th" | "en", Record<string, string>> = {
  th: {
    "laughter": " ฮ่า ๆ ", "wah": " ว้าว ", "ah!": " อ๊ะ ", "oh!": " โอ้ ", "yo": " โย่ว ", "hmph": " หึ ",
    "mm": " อืม ", "hm": " อืม ", "mhm": " อื้อ ", "ah?": " อ๊ะ? ", "oh?": " โอ๊ะ? ", "eh?": " เอ๊ะ? ", "hm?": " หือ? ",
    "sigh": " เฮ้อ ", "breath": " ", "exhale": " ", "sniff": " ", "cough": " ", "sneeze": " ",
    "speak": " อะแฮ่ม ", "struggle": " ", "sleep": " ",
  },
  en: {
    "laughter": " ha ha ", "wah": " wow ", "ah!": " ah ", "oh!": " oh ", "yo": " yo ", "hmph": " hmph ",
    "mm": " mm ", "hm": " hm ", "mhm": " uh-huh ", "ah?": " ah? ", "oh?": " oh? ", "eh?": " eh? ", "hm?": " hm? ",
    "sigh": " ", "breath": " ", "exhale": " ", "sniff": " ", "cough": " ", "sneeze": " ",
    "speak": " ahem ", "struggle": " ", "sleep": " ",
  },
};

/* ---------------- Thai numbers and units ---------------- */
// Thai is read far more naturally when numbers and units are words. "160/100" or
// "92 mg/dL" makes the neural voice stumble or switch to an English reading, which
// sounds like a different person in the middle of a sentence.
const TH_DIGIT = ["ศูนย์", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];

/** A whole number the way a Thai speaker says it: 160 -> หนึ่งร้อยหกสิบ, 21 -> ยี่สิบเอ็ด. */
function thaiInt(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "";
  const v = Math.floor(n);
  if (v === 0) return "ศูนย์";
  if (v >= 1_000_000) {
    const m = Math.floor(v / 1_000_000);
    const rest = v % 1_000_000;
    return `${thaiInt(m)}ล้าน${rest ? thaiInt(rest) : ""}`;
  }
  let out = "";
  let rest = v;
  for (const [size, word] of [[100000, "แสน"], [10000, "หมื่น"], [1000, "พัน"], [100, "ร้อย"]] as [number, string][]) {
    const d = Math.floor(rest / size);
    if (d) { out += `${thaiInt(d)}${word}`; rest %= size; }
  }
  const tens = Math.floor(rest / 10);
  const ones = rest % 10;
  if (tens) out += tens === 1 ? "สิบ" : tens === 2 ? "ยี่สิบ" : `${TH_DIGIT[tens]}สิบ`;
  if (ones) out += ones === 1 && tens > 0 ? "เอ็ด" : TH_DIGIT[ones];
  return out;
}

/** Digits, clock times, blood pressure and units in a Thai sentence. */
function thaiSay(s: string): string {
  return s
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .replace(/mg\s*\/\s*dL/gi, " มิลลิกรัมต่อเดซิลิตร ")
    .replace(/\bmmHg\b/gi, " มิลลิเมตรปรอท ")
    .replace(/\bbpm\b/gi, " ครั้งต่อนาที ")
    .replace(/\bkg\b/gi, " กิโลกรัม ")
    .replace(/\bcm\b/gi, " เซนติเมตร ")
    .replace(/°\s*C/gi, " องศาเซลเซียส ")
    .replace(/%/g, " เปอร์เซ็นต์ ")
    .replace(/(\d{1,2}):(\d{2})/g, (_m, h: string, mi: string) => {
      const hh = thaiInt(Number(h));
      return Number(mi) ? `${hh}นาฬิกา${thaiInt(Number(mi))}นาที` : `${hh}นาฬิกา`;
    })
    .replace(/(\d+)\s*\/\s*(\d+)/g, (_m, a: string, b: string) => `${thaiInt(Number(a))}ต่อ${thaiInt(Number(b))}`)
    .replace(/(\d+(?:\.\d+)?)/g, (_m, d: string) =>
      d.includes(".") ? d.split(".").map((p) => thaiInt(Number(p))).join("จุด") : thaiInt(Number(d)))
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Turns an AI reply into text the chosen voice can say.
 * Botnoi keeps its tags exactly; Edge/local hear interjections and pauses instead.
 */
export function speakable(text: string, lang: "th" | "en", engine: "botnoi" | "edge" | "local"): string {
  let s = text
    .replace(/<[^>]+>/g, " ")
    .replace(/\p{Extended_Pictographic}/gu, " ")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[*_`#>~|]+/g, " ")
    .replace(/[()[\]]/g, (m) => (m === "[" || m === "]" ? m : " "));
  // Small models sometimes wrap a pause in brackets: [delay{1}] means delay{1}.
  s = s.replace(/\[\s*delay\s*\{\s*(\d+(?:\.\d+)?)\s*\}\s*\]/gi, "delay{$1}");
  if (engine === "botnoi") {
    // Botnoi V4 reads delay{n} as a real pause: keep it exactly as documented (no space before the brace).
    s = s.replace(/delay\s*\{\s*(\d+(?:\.\d+)?)\s*\}/gi, (_m, n: string) => `delay{${n}}`);
    // Keep only the tags Botnoi V4 actually supports, written exactly as documented.
    s = s.replace(/\[([^\]\n]{1,12})\]/g, (_m, tag: string) => {
      const t = tag.trim().toLowerCase();
      return (KNOWN_TAGS as readonly string[]).includes(t) ? `[${t}]` : " ";
    });
  } else {
    // The other engines have no sound tags: a pause becomes an ellipsis, which they read as a natural beat.
    s = s.replace(/delay\s*\{\s*\d+(?:\.\d+)?\s*\}/gi, " … ");
    s = s.replace(/\[([^\]\n]{1,12})\]/g, (_m, tag: string) => TAG_WORDS[lang][tag.trim().toLowerCase()] ?? " ");
  }
  const out = s
    .replace(/\s+([,.!?…])/g, "$1")
    .replace(/…{2,}/g, "…")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (lang === "th" ? thaiSay(out) : out).slice(0, engine === "botnoi" ? 950 : 1500);
}

/* ---------------- Botnoi V4 ---------------- */
const botnoiToken = () => (process.env.BOTNOI_TOKEN || "").trim();
const botnoiSpeaker = () => (process.env.BOTNOI_SPEAKER || "2").trim();

async function botnoiToFile(text: string, lang: "th", rate: number, out: string): Promise<void> {
  const token = botnoiToken();
  if (!token) throw new Error("botnoi not configured");
  const res = await fetch("https://api-voice.botnoi.ai/openapi/v1/generate_audio_v4", {
    method: "POST",
    headers: { "botnoi-token": token, "Content-Type": "application/json" },
    body: JSON.stringify({
      text: speakable(text, lang, "botnoi"),
      speaker: botnoiSpeaker(),
      volume: 100,
      speed: Math.min(2, Math.max(0.5, rate || 1)),
      type_media: "mp3",
      save_file: "True",
      language: "th",
      split_english: true,
      trim_breath: true,
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`botnoi HTTP ${res.status}: ${(await res.text()).slice(0, 180)}`);
  const data: any = await res.json();
  if (!data?.audio_url) throw new Error("botnoi returned no audio_url");
  const audio = await fetch(data.audio_url, { signal: AbortSignal.timeout(30_000) });
  if (!audio.ok) throw new Error(`botnoi audio HTTP ${audio.status}`);
  const tmp = tmpName(out);
  fs.writeFileSync(tmp, Buffer.from(await audio.arrayBuffer()));
  fs.renameSync(tmp, out);
}

/* ---------------- Microsoft Edge synthesis ---------------- */
const xmlEscape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function edgeToFile(text: string, lang: "th" | "en", rate: number, out: string): Promise<void> {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 8000, synthesisTimeoutMs: 25_000 });
  try {
    await tts.setMetadata(edgeVoice(lang), OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    // Thai voices are a little more measured than the English one; a small lift keeps
    // Kumarn the same lively boy in both languages. Edge wants a relative percentage.
    const thaiSpeed = lang === "th" ? Number(process.env.KUMARN_SPEED_TH) || 1.04 : 1;
    const ratePct = Math.round((Math.min(1.4, Math.max(0.6, (rate || 0.95) * thaiSpeed)) - 1) * 100);
    const { audioStream } = tts.toStream(xmlEscape(speakable(text, lang, "edge")), {
      pitch: edgePitch(lang),
      rate: `${ratePct >= 0 ? "+" : ""}${ratePct}%`,
    });
    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("edge tts timeout")), 25_000);
      audioStream.on("data", (d: Buffer) => chunks.push(Buffer.from(d)));
      audioStream.once("error", (e) => { clearTimeout(timer); reject(e); });
      audioStream.once("close", () => { clearTimeout(timer); resolve(); });
    });
    const buf = Buffer.concat(chunks);
    if (!buf.length) throw new Error("edge tts returned no audio");
    const tmp = tmpName(out);
    fs.writeFileSync(tmp, buf);
    fs.renameSync(tmp, out);
  } finally {
    try { tts.close(); } catch { /* ignore */ }
  }
}

/* ---------------- offline synthesis ---------------- */
async function localToFile(text: string, lang: "th" | "en", rate: number, out: string): Promise<void> {
  const voice = localVoice(lang);
  if (!voice) throw new Error("no local voice");
  const wpm = Math.min(260, Math.max(100, Math.round((lang === "th" ? 150 : 185) * (rate || 0.92))));
  const clean = speakable(text, lang, "local").slice(0, 600);
  await new Promise<void>((resolve, reject) => {
    const tmp = tmpName(out);
    const cmd = espeak ? "espeak-ng" : "say";
    const args = espeak
      ? ["-v", voice, "-s", String(wpm), "-w", tmp, "--stdin"]
      : ["-v", voice, "-r", String(wpm), "-o", tmp, "--file-format=WAVE", "--data-format=LEI16@22050", "-f", "-"];
    const p = spawn(cmd, args, { stdio: ["pipe", "ignore", "ignore"] });
    const timer = setTimeout(() => { p.kill(); reject(new Error("tts timeout")); }, 20_000);
    p.on("error", (e) => { clearTimeout(timer); reject(e); });
    p.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0 && fs.existsSync(tmp)) { fs.renameSync(tmp, out); resolve(); }
      else reject(new Error(`${cmd} exited with ${code}`));
    });
    p.stdin.end(clean);
  });
}

/* ---------------- public API ---------------- */
export async function ttsStatus() {
  await ready;
  const botnoi = !!botnoiToken();
  const edge = await probeEdge();
  const engines: { th: VoiceEngine | null; en: VoiceEngine | null } = {
    th: botnoi ? "botnoi" : edge ? "edge" : localVoice("th") ? "local" : null,
    en: edge ? "edge" : localVoice("en") ? "local" : null,
  };
  const label = (l: "th" | "en") => {
    if (engines[l] === "botnoi") return `Botnoi V4 · น้องกุมาร (${botnoiSpeaker()})`;
    if (engines[l] === "edge") return `Microsoft Neural · ${edgeVoice(l)}`;
    return espeak ? `espeak-ng (${localVoice(l)})` : localVoice(l);
  };
  return {
    available: !!(engines.th || engines.en),
    engine: engines.th ?? engines.en,
    engines,
    voices: { th: label("th"), en: label("en") },
  };
}

/** Returns a cached audio file with the spoken text, using the best engine for the language. */
export async function synthesize(text: string, lang: string, rate: number): Promise<SpeechFile> {
  await ready;
  const L: "th" | "en" = lang === "th" ? "th" : "en";
  const attempts: VoiceEngine[] = [];
  if (L === "th" && botnoiToken()) attempts.push("botnoi");
  if (await probeEdge()) attempts.push("edge");
  if (localVoice(L)) attempts.push("local");
  if (!attempts.length) throw new Error("no voice");

  let lastError: unknown = null;
  for (const engine of attempts) {
    // The free Edge service occasionally answers with an empty stream; one quick retry fixes it.
    const tries = engine === "edge" ? 2 : 1;
    for (let n = 0; n < tries; n++) {
      try {
        return await synthWith(engine, text, L, rate);
      } catch (e) {
        lastError = e;
        console.error(`[tts] ${engine} failed:`, (e as Error).message);
        if (n + 1 < tries) await new Promise((r) => setTimeout(r, 400));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error("no voice");
}

async function synthWith(engine: VoiceEngine, text: string, lang: "th" | "en", rate: number): Promise<SpeechFile> {
  const mime = engine === "local" ? "audio/wav" : "audio/mpeg";
  const ext = engine === "local" ? ".wav" : ".mp3";
  const key = `${engine}|${lang}|${rate}|${engine === "edge" ? edgeVoice(lang) + edgePitch(lang) + (lang === "th" ? `|${process.env.KUMARN_SPEED_TH || "1.04"}` : "") : ""}|${text}`;
  const file = path.join(CACHE, crypto.createHash("sha1").update(key).digest("hex") + ext);
  if (fs.existsSync(file)) return { file, mime, engine };
  if (engine === "botnoi") await botnoiToFile(text, "th", rate, file);
  else if (engine === "edge") await edgeToFile(text, lang, rate, file);
  else await localToFile(text, lang, rate, file);
  return { file, mime, engine };
}
