import { useMemo, useState } from "react";
import { useApp } from "../store";
import { speak } from "../lib/speech";
import { GameProps, ROUNDS, rand } from "./index";

/** Pairs of pictures where one tile is the odd one out. */
const PAIRS: Record<GameProps["level"], [string, string][]> = {
  easy: [
    ["🍎", "🍌"], ["🐶", "🐱"], ["🚗", "🚲"], ["🌞", "🌙"], ["⭐", "❤️"], ["🌳", "🌷"], ["🍪", "🍕"],
  ],
  medium: [
    ["🍎", "🍏"], ["🐶", "🐺"], ["🐱", "🐯"], ["🚗", "🚙"], ["🌼", "🌻"], ["🐟", "🐠"], ["😀", "😃"], ["☂️", "🌂"],
  ],
  hard: [
    ["🔵", "🟣"], ["🟠", "🔴"], ["🟢", "🟡"], ["▲", "△"], ["●", "◯"], ["b", "d"], ["6", "9"], ["M", "W"],
  ],
};

const SIZE = { easy: 4, medium: 6, hard: 9 } as const;

export default function OddOne({ level, onFinish }: GameProps) {
  const { t, lang } = useApp();
  const size = SIZE[level];
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [ok, setOk] = useState(false);

  const q = useMemo(() => {
    const pairs = PAIRS[level];
    const [same, odd] = pairs[rand(0, pairs.length - 1)];
    const at = rand(0, size - 1);
    return { tiles: Array.from({ length: size }, (_, i) => (i === at ? odd : same)), at };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, level, size]);

  function pick(i: number) {
    if (ok) return;
    if (i === q.at) {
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
      <p style={{ textAlign: "center" }}>{t("tapOdd")}</p>
      <div className="odd-grid" style={{ gridTemplateColumns: `repeat(${size === 4 ? 2 : 3}, minmax(0, 1fr))` }}>
        {q.tiles.map((x, i) => (
          <button key={i} className={ok && i === q.at ? "done" : ""} onClick={() => pick(i)} aria-label={`tile ${i + 1}`}>{x}</button>
        ))}
      </div>
      {ok && <p className="msg-ok">{t("correct")}</p>}
      {!ok && wrong > 0 && <p className="msg-bad">{t("tryAgain")}</p>}
    </div>
  );
}
