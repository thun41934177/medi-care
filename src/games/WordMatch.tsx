import { useMemo, useState } from "react";
import { useApp } from "../store";
import { speak } from "../lib/speech";
import { GameProps, ROUNDS, rand, shuffle } from "./index";

const WORDS: { emoji: string; en: string; th: string }[] = [
  { emoji: "🍎", en: "Apple", th: "แอปเปิล" },
  { emoji: "🐶", en: "Dog", th: "หมา" },
  { emoji: "🐱", en: "Cat", th: "แมว" },
  { emoji: "🏠", en: "House", th: "บ้าน" },
  { emoji: "🌞", en: "Sun", th: "พระอาทิตย์" },
  { emoji: "🐟", en: "Fish", th: "ปลา" },
  { emoji: "🌸", en: "Flower", th: "ดอกไม้" },
  { emoji: "🚗", en: "Car", th: "รถ" },
  { emoji: "📚", en: "Book", th: "หนังสือ" },
  { emoji: "🔑", en: "Key", th: "กุญแจ" },
  { emoji: "🍌", en: "Banana", th: "กล้วย" },
  { emoji: "☂️", en: "Umbrella", th: "ร่ม" },
  { emoji: "🪑", en: "Chair", th: "เก้าอี้" },
  { emoji: "🥛", en: "Milk", th: "นม" },
  { emoji: "🍚", en: "Rice", th: "ข้าว" },
  { emoji: "🐘", en: "Elephant", th: "ช้าง" },
];

export default function WordMatch({ level, onFinish }: GameProps) {
  const { t, lang } = useApp();
  const count = level === "easy" ? 3 : level === "medium" ? 4 : 6;
  const reverse = level === "hard"; // show the word, pick the picture
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [ok, setOk] = useState(false);

  const q = useMemo(() => {
    const target = WORDS[rand(0, WORDS.length - 1)];
    const others = shuffle(WORDS.filter((w) => w !== target)).slice(0, count - 1);
    return { target, options: shuffle([target, ...others]) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, level, count]);

  function pick(word: (typeof WORDS)[number]) {
    if (ok) return;
    if (word.emoji === q.target.emoji) {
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
    }
  }

  return (
    <div>
      <div className="progress"><i style={{ width: `${(round / ROUNDS) * 100}%` }} /></div>
      <p style={{ textAlign: "center" }}>{reverse ? t("tapPicWord") : t("tapWordPic")}</p>
      {reverse
        ? <div className="big">{q.target[lang]}</div>
        : <div className="big" style={{ fontSize: "4.8rem", lineHeight: 1.15 }}>{q.target.emoji}</div>}
      <div className="choices">
        {q.options.map((w) => (
          <button key={w.en} onClick={() => pick(w)} style={reverse ? { fontSize: "2.4rem" } : { fontSize: "1.5rem" }}>
            {reverse ? w.emoji : w[lang]}
          </button>
        ))}
      </div>
      {ok && <p className="msg-ok">{t("correct")}</p>}
      {!ok && wrong > 0 && <p className="msg-bad">{t("tryAgain")}</p>}
    </div>
  );
}
