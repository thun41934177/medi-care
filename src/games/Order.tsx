import { useMemo, useState } from "react";
import { useApp } from "../store";
import { speak } from "../lib/speech";
import { GameProps, ROUNDS, shuffle } from "./index";

const COUNT = { easy: 4, medium: 6, hard: 9 } as const;

export default function Order({ level, onFinish }: GameProps) {
  const { t, lang } = useApp();
  const total = COUNT[level];
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [next, setNext] = useState(1);
  const [wrong, setWrong] = useState(0);
  const [ok, setOk] = useState(false);

  const nums = useMemo(
    () => shuffle(Array.from({ length: total }, (_, i) => i + 1)),
    [round, total]
  );

  function tap(n: number) {
    if (ok) return;
    if (n !== next) {
      setWrong(wrong + 1);
      return;
    }
    if (n < total) {
      setNext(n + 1);
      return;
    }
    setOk(true);
    const s = score + (wrong === 0 ? 1 : 0);
    setScore(s);
    speak(t("correct"), lang);
    setTimeout(() => {
      setOk(false);
      setNext(1);
      setWrong(0);
      if (round + 1 >= ROUNDS) onFinish(s, ROUNDS);
      else setRound(round + 1);
    }, 1000);
  }

  return (
    <div>
      <div className="progress"><i style={{ width: `${(round / ROUNDS) * 100}%` }} /></div>
      <p style={{ textAlign: "center" }}>{t("tapOrder")}</p>
      <div className="order-grid" style={{ gridTemplateColumns: `repeat(${total === 4 ? 2 : 3}, minmax(0, 1fr))` }}>
        {nums.map((n) => (
          <button
            key={n}
            className={n < next || ok ? "done" : ""}
            onClick={() => tap(n)}
            disabled={n < next || ok}
            aria-label={`${n}`}
          >
            {n}
          </button>
        ))}
      </div>
      {ok && <p className="msg-ok">{t("correct")}</p>}
      {!ok && wrong > 0 && <p className="msg-bad">{t("tryAgain")}</p>}
    </div>
  );
}
