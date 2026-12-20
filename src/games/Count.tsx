import { useMemo, useState } from "react";
import { useApp } from "../store";
import { speak } from "../lib/speech";
import { GameProps, ROUNDS, rand, shuffle } from "./index";

const POOL = ["🍎", "⭐", "🐟", "🌼", "🎈", "🍪", "🐦", "🚗", "🧸", "🍌"];

export default function Count({ level, onFinish }: GameProps) {
  const { t, lang } = useApp();
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [ok, setOk] = useState(false);

  const q = useMemo(() => {
    const n = level === "easy" ? rand(2, 5) : level === "medium" ? rand(4, 8) : rand(6, 12);
    const emoji = POOL[rand(0, POOL.length - 1)];
    const bad = new Set<number>();
    while (bad.size < 3) {
      const w = rand(1, 12);
      if (w !== n) bad.add(w);
    }
    return { n, emoji, choices: shuffle([n, ...bad]) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, level]);

  function pick(n: number) {
    if (ok) return;
    if (n === q.n) {
      setOk(true);
      const s = score + (wrong === 0 ? 1 : 0);
      setScore(s);
      speak(t("correct"), lang);
      setTimeout(() => {
        setOk(false);
        setWrong(0);
        if (round + 1 >= ROUNDS) onFinish(s, ROUNDS);
        else setRound(round + 1);
      }, 900);
    } else {
      setWrong(wrong + 1);
      speak(t("tryAgain"), lang);
    }
  }

  return (
    <div>
      <div className="progress"><i style={{ width: `${(round / ROUNDS) * 100}%` }} /></div>
      <p style={{ textAlign: "center" }}>{t("howMany")}</p>
      <div className="count-items" aria-hidden="true">
        {Array.from({ length: q.n }, (_, i) => <span key={i}>{q.emoji}</span>)}
      </div>
      <div className="choices">
        {q.choices.map((n) => <button key={n} onClick={() => pick(n)}>{n}</button>)}
      </div>
      {ok && <p className="msg-ok">{t("correct")}</p>}
      {!ok && wrong > 0 && <p className="msg-bad">{t("tryAgain")}</p>}
    </div>
  );
}
