import type { ComponentType } from "react";
import type { Key } from "../i18n";
import type { IconName } from "../components/Icon";
import ColorMatch from "./ColorMatch";
import MathQuiz from "./MathQuiz";
import MemoryCards from "./MemoryCards";
import Pattern from "./Pattern";
import OddOne from "./OddOne";
import Count from "./Count";
import Order from "./Order";
import WordMatch from "./WordMatch";
import Dominoes from "./Dominoes";

export type Level = "easy" | "medium" | "hard";
export interface GameProps { level: Level; onFinish: (score: number, total: number) => void }

export const GAMES: { id: string; ico: IconName; title: Key; desc: Key; Comp: ComponentType<GameProps> }[] = [
  { id: "color", ico: "palette", title: "colorMatch", desc: "colorMatchDesc", Comp: ColorMatch },
  { id: "math", ico: "calc", title: "mathQuiz", desc: "mathQuizDesc", Comp: MathQuiz },
  { id: "memory", ico: "cards", title: "memory", desc: "memoryDesc", Comp: MemoryCards },
  { id: "pattern", ico: "trend", title: "pattern", desc: "patternDesc", Comp: Pattern },
  { id: "odd", ico: "star", title: "oddOne", desc: "oddOneDesc", Comp: OddOne },
  { id: "count", ico: "plus", title: "countGame", desc: "countGameDesc", Comp: Count },
  { id: "order", ico: "clock", title: "orderGame", desc: "orderGameDesc", Comp: Order },
  { id: "word", ico: "globe", title: "wordMatch", desc: "wordMatchDesc", Comp: WordMatch },
  { id: "domino", ico: "domino", title: "dominoes", desc: "dominoesDesc", Comp: Dominoes },
];

export const ROUNDS = 5;
export const shuffle = <T,>(a: T[]): T[] => [...a].sort(() => Math.random() - 0.5);
export const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
