import { db, todayStr, HealthLog } from "../db";
import type { Lang } from "../i18n";

/**
 * Kumarn's monitor: reads the resident's own data on this device (medicines, doses, health readings, games)
 * and turns it into short notices plus a summary the AI can use. Nothing here leaves the device except the
 * summary sent along with a Kumarn chat message.
 */

export type Level = "urgent" | "check" | "info" | "good";
export interface Notice { id: string; level: Level; text: string; to?: string }
export interface Watch { notices: Notice[]; summary: string }

const HOUR = 3600_000;
const minutes = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const nowMinutes = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

/** Same limits as the Health page and the administrator dashboard. */
const bpHigh = (h: HealthLog) => (h.sys !== undefined && h.sys >= 160) || (h.dia !== undefined && h.dia >= 100);
const bpLow = (h: HealthLog) => (h.sys !== undefined && h.sys < 90) || (h.dia !== undefined && h.dia < 55);
const sugarHigh = (h: HealthLog) => h.sugar !== undefined && h.sugar >= 250;
const sugarLow = (h: HealthLog) => h.sugar !== undefined && h.sugar < 70;
const sleepShort = (h: HealthLog) => h.sleep !== undefined && h.sleep < 3;

const TXT = {
  missed: { en: (n: string, t: string) => `You have not taken ${n} (${t}) yet.`, th: (n: string, t: string) => `ยังไม่ได้ทานยา ${n} (${t}) นะครับ` },
  next: { en: (n: string, t: string) => `Next medicine: ${n} at ${t}.`, th: (n: string, t: string) => `ยาตัวถัดไป: ${n} เวลา ${t} ครับ` },
  allTaken: { en: "All of today's medicines are taken. Well done!", th: "วันนี้ทานยาครบแล้ว เก่งมากครับ" },
  bpHigh: { en: (r: string) => `Your last blood pressure ${r} is high. Please tell a nurse.`, th: (r: string) => `ความดันล่าสุด ${r} สูงไป ควรบอกพยาบาลนะครับ` },
  bpLow: { en: (r: string) => `Your last blood pressure ${r} is low. Please tell a nurse.`, th: (r: string) => `ความดันล่าสุด ${r} ต่ำไป ควรบอกพยาบาลนะครับ` },
  sugarHigh: { en: (r: number) => `Your last blood sugar ${r} mg/dL is high. Please tell a nurse.`, th: (r: number) => `น้ำตาลล่าสุด ${r} สูงไป ควรบอกพยาบาลนะครับ` },
  sugarLow: { en: (r: number) => `Your last blood sugar ${r} mg/dL is low. Please tell a nurse now.`, th: (r: number) => `น้ำตาลล่าสุด ${r} ต่ำไป ควรบอกพยาบาลเดี๋ยวนี้นะครับ` },
  sleep: { en: (h: number) => `You slept only ${h} hours. Shall we rest a little today?`, th: (h: number) => `เมื่อคืนนอนแค่ ${h} ชั่วโมง วันนี้พักผ่อนเยอะ ๆ นะครับ` },
  sad: { en: "You felt sad earlier. I am here if you want to talk.", th: "เมื่อกี้รู้สึกเศร้า อยากคุยกับผมไหมครับ" },
  noReading: { en: "No health check today yet. Shall we record one?", th: "วันนี้ยังไม่ได้บันทึกสุขภาพ บันทึกกันไหมครับ" },
  noGame: { en: "How about a brain game today?", th: "วันนี้เล่นเกมฝึกสมองกันไหมครับ" },
};

/** Facts for the AI, in the conversation's language. The Thai wording was tested with qwen2.5:7b: English facts, or
 *  "not due yet" phrased like the overdue line, made it tell residents an overdue medicine could wait. */
const FACT = {
  noSchedule: { en: "No medicine schedule is set.", th: "ยังไม่ได้ตั้งตารางยา" },
  took: { en: (n: string, t: string) => `The resident HAS taken ${n} (due ${t}) today.`, th: (n: string, t: string) => `วันนี้ผู้สูงอายุทานยา ${n} (เวลา ${t}) แล้ว` },
  overdue: { en: (n: string, t: string) => `The resident has NOT taken ${n} yet. It was due at ${t} and is now overdue.`, th: (n: string, t: string) => `ยา ${n}: ยังไม่ได้ทาน เลยเวลา ${t} มาแล้ว ต้องทานตอนนี้เลย` },
  later: { en: (n: string, t: string) => `${n} is due later today at ${t}, so it is not time for it yet.`, th: (n: string, t: string) => `ยา ${n}: ทานตอน ${t} (ตัวนี้รอได้ ยังไม่ต้องทานตอนนี้)` },
  noneTaken: { en: "The resident has not taken any medicine yet today.", th: "วันนี้ผู้สูงอายุยังไม่ได้ทานยาเลยสักตัว" },
  bp: { en: (r: string, s: string) => `Latest blood pressure (last 24 hours): ${r}, which is ${s}.`, th: (r: string, s: string) => `ความดันล่าสุด (24 ชั่วโมงที่ผ่านมา) ${r} ซึ่ง${s}` },
  sugar: { en: (r: number, s: string) => `Latest blood sugar: ${r} mg/dL, which is ${s}.`, th: (r: number, s: string) => `น้ำตาลในเลือดล่าสุด ${r} mg/dL ซึ่ง${s}` },
  level: { en: { high: "HIGH", low: "LOW", ok: "normal" }, th: { high: "สูงเกินไป", low: "ต่ำเกินไป", ok: "ปกติ" } },
  sleep: { en: (h: number) => `Last sleep: ${h} hours.`, th: (h: number) => `นอนหลับล่าสุด ${h} ชั่วโมง` },
  mood: { en: (m: string) => `Latest mood: ${m}.`, th: (m: string) => `อารมณ์ล่าสุด: ${({ great: "ดีมาก", okay: "ปกติ", sad: "เศร้า" } as Record<string, string>)[m] ?? m}` },
  noReading: { en: "No health reading recorded today.", th: "วันนี้ยังไม่ได้บันทึกสุขภาพ" },
  noGame: { en: "No brain game played today.", th: "วันนี้ยังไม่ได้เล่นเกมฝึกสมอง" },
  game: { en: (g: string, sc: number, tot: number) => `The resident played the ${g} game today (score ${sc} of ${tot}).`, th: (g: string, sc: number, tot: number) => `วันนี้เล่นเกม ${g} แล้ว (ได้ ${sc} จาก ${tot} คะแนน)` },
};

export async function watchResident(lang: Lang): Promise<Watch> {
  const L = lang;
  const notices: Notice[] = [];
  const facts: string[] = [];
  const now = nowMinutes();

  /* medicines */
  const meds = (await db.meds.toArray()).sort((a, b) => a.time.localeCompare(b.time));
  const doses = await db.doses.where("date").equals(todayStr()).toArray();
  const taken = new Set(doses.filter((d) => d.status === "taken").map((d) => d.medId));
  const missed = meds.filter((m) => !taken.has(m.id!) && minutes(m.time) + 30 <= now); // 30 min grace after the alarm
  const upcoming = meds.filter((m) => !taken.has(m.id!) && minutes(m.time) > now);
  for (const m of missed) notices.push({ id: `med-${m.id}`, level: "check", text: TXT.missed[L](m.name, m.time), to: "/meds" });
  if (upcoming[0]) notices.push({ id: "next-med", level: "info", text: TXT.next[L](upcoming[0].name, upcoming[0].time), to: "/meds" });
  if (meds.length && !missed.length && !upcoming.length && meds.every((m) => taken.has(m.id!))) notices.push({ id: "meds-done", level: "good", text: TXT.allTaken[L] });
  // One plain sentence per medicine: tested with qwen2.5:7b, labelled lists made it claim missed medicines were taken (5 of 5 answers)
  if (!meds.length) facts.push(FACT.noSchedule[L]);
  for (const m of meds) {
    if (taken.has(m.id!)) facts.push(FACT.took[L](m.name, m.time));
    else if (minutes(m.time) + 30 <= now) facts.push(FACT.overdue[L](m.name, m.time));
    else facts.push(FACT.later[L](m.name, m.time));
  }
  if (meds.length && !meds.some((m) => taken.has(m.id!))) facts.push(FACT.noneTaken[L]);

  /* health readings */
  const latest = await db.health.orderBy("at").reverse().limit(10).toArray();
  const recent = latest.filter((h) => Date.now() - h.at < 24 * HOUR);
  const lastBp = recent.find((h) => h.sys !== undefined || h.dia !== undefined);
  const lastSugar = recent.find((h) => h.sugar !== undefined);
  const lastSleep = recent.find((h) => h.sleep !== undefined);
  const lastMood = recent.find((h) => h.mood);
  if (lastBp) {
    const r = `${lastBp.sys ?? "?"}/${lastBp.dia ?? "?"}`;
    if (bpHigh(lastBp)) notices.push({ id: "bp", level: "urgent", text: TXT.bpHigh[L](r), to: "/health" });
    else if (bpLow(lastBp)) notices.push({ id: "bp", level: "urgent", text: TXT.bpLow[L](r), to: "/health" });
    facts.push(FACT.bp[L](r, FACT.level[L][bpHigh(lastBp) ? "high" : bpLow(lastBp) ? "low" : "ok"]));
  }
  if (lastSugar) {
    if (sugarHigh(lastSugar)) notices.push({ id: "sugar", level: "urgent", text: TXT.sugarHigh[L](lastSugar.sugar!), to: "/health" });
    else if (sugarLow(lastSugar)) notices.push({ id: "sugar", level: "urgent", text: TXT.sugarLow[L](lastSugar.sugar!), to: "/health" });
    facts.push(FACT.sugar[L](lastSugar.sugar!, FACT.level[L][sugarHigh(lastSugar) ? "high" : sugarLow(lastSugar) ? "low" : "ok"]));
  }
  if (lastSleep) {
    if (sleepShort(lastSleep)) notices.push({ id: "sleep", level: "check", text: TXT.sleep[L](lastSleep.sleep!), to: "/health" });
    facts.push(FACT.sleep[L](lastSleep.sleep!));
  }
  if (lastMood) {
    if (lastMood.mood === "sad") notices.push({ id: "mood", level: "check", text: TXT.sad[L] });
    facts.push(FACT.mood[L](lastMood.mood!));
  }
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  if (!latest.some((h) => h.at >= todayStart.getTime())) {
    notices.push({ id: "no-reading", level: "info", text: TXT.noReading[L], to: "/health" });
    facts.push(FACT.noReading[L]);
  }

  /* games */
  const lastGame = await db.games.orderBy("at").last();
  if (!lastGame || lastGame.at < todayStart.getTime()) {
    notices.push({ id: "no-game", level: "info", text: TXT.noGame[L], to: "/games" });
    facts.push(FACT.noGame[L]);
  } else facts.push(FACT.game[L](lastGame.game, lastGame.score, lastGame.total));

  const order: Record<Level, number> = { urgent: 0, check: 1, info: 2, good: 3 };
  notices.sort((a, b) => order[a.level] - order[b.level]);
  return { notices, summary: facts.map((f) => `- ${f}`).join("\n") };
}

/** How many notices need the resident's attention (shown as a badge on Kumarn's button). */
export const attentionCount = (w: Watch | null) => w?.notices.filter((n) => n.level === "urgent" || n.level === "check").length ?? 0;

/**
 * Cleans an AI reply before it is shown or spoken: Kumarn is a boy, so Thai female endings become "ครับ",
 * and stray Chinese/Japanese text (small Qwen models sometimes drift into it) is dropped.
 */
export function tidyReply(text: string, lang: Lang): string {
  let s = text.replace(/[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]+[^\s.!?]*/g, "");
  if (lang === "th") s = s.replace(/นะคะ/g, "นะครับ").replace(/ค่ะ/g, "ครับ").replace(/คะ(?=[\s?!.,]|$)/g, "ครับ");
  return s.replace(/[ \t]{2,}/g, " ");
}
