import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "../store";
import { speak } from "../lib/speech";
import Icon from "../components/Icon";
import type { GameProps } from "./index";

type Side = "left" | "right";
type Tile = { id: number; a: number; b: number };
type Placed = { id: number; a: number; b: number };
type Difficulty = "relaxed" | "classic";
type Notice = "doesNotFit" | "wrongEnd" | "drew" | null;
type Hint =
  | { kind: "move"; tileId: number; end: Side }
  | { kind: "draw" }
  | { kind: "pass" }
  | null;

type RoundState = {
  phase: "playing" | "over";
  playerHand: Tile[];
  friendHand: Tile[];
  drawPile: Tile[];
  board: Placed[];
  openLeft: number | null;
  openRight: number | null;
  selected: number | null;
  turn: "player" | "friend";
  winner: "player" | "friend" | "tie" | null;
  endReason: "finished" | "blocked" | null;
  lastPlacedId: number | null;
};

type Move = {
  tile: Tile;
  end: Side;
  placed: Placed;
  nextLeft: number;
  nextRight: number;
};

const PIP_COLORS = [
  "#7A7468",
  "#B84A39",
  "#2E6F5E",
  "#2F5D8A",
  "#8A5A2B",
  "#6B4C9A",
  "#8A6A00",
];

const PIPS: Record<number, Array<[number, number]>> = {
  0: [],
  1: [[50, 50]],
  2: [
    [31, 31],
    [69, 69],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [31, 31],
    [69, 31],
    [31, 69],
    [69, 69],
  ],
  5: [
    [29, 29],
    [71, 29],
    [50, 50],
    [29, 71],
    [71, 71],
  ],
  6: [
    [31, 24],
    [69, 24],
    [31, 50],
    [69, 50],
    [31, 76],
    [69, 76],
  ],
};

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function sortHand(hand: Tile[]): Tile[] {
  return [...hand].sort(
    (x, y) => x.a + x.b - (y.a + y.b) || Math.max(x.a, x.b) - Math.max(y.a, y.b),
  );
}

function pipTotal(hand: Tile[]): number {
  return hand.reduce((sum, tile) => sum + tile.a + tile.b, 0);
}

function canPlayAny(hand: Tile[], left: number | null, right: number | null): boolean {
  if (left === null || right === null) return hand.length > 0;
  return hand.some(
    (tile) => tile.a === left || tile.b === left || tile.a === right || tile.b === right,
  );
}

function validEnds(tile: Tile, left: number | null, right: number | null): Side[] {
  if (left === null || right === null) return [];
  const ends: Side[] = [];
  if (tile.a === left || tile.b === left) ends.push("left");
  if (tile.a === right || tile.b === right) ends.push("right");
  return ends;
}

function listMoves(hand: Tile[], left: number | null, right: number | null): Move[] {
  if (left === null || right === null) {
    return hand.map((tile) => ({
      tile,
      end: "right" as Side,
      placed: { id: tile.id, a: tile.a, b: tile.b },
      nextLeft: tile.a,
      nextRight: tile.b,
    }));
  }
  const moves: Move[] = [];
  for (const tile of hand) {
    if (tile.a === left || tile.b === left) {
      const placed =
        tile.b === left
          ? { id: tile.id, a: tile.a, b: tile.b }
          : { id: tile.id, a: tile.b, b: tile.a };
      moves.push({ tile, end: "left", placed, nextLeft: placed.a, nextRight: right });
    }
    if (tile.a === right || tile.b === right) {
      const placed =
        tile.a === right
          ? { id: tile.id, a: tile.a, b: tile.b }
          : { id: tile.id, a: tile.b, b: tile.a };
      moves.push({ tile, end: "right", placed, nextLeft: left, nextRight: placed.b });
    }
  }
  return moves;
}

function makeDeck(): Tile[] {
  const deck: Tile[] = [];
  let id = 0;
  for (let a = 0; a <= 6; a += 1) {
    for (let b = a; b <= 6; b += 1) {
      deck.push({ id: (id += 1), a, b });
    }
  }
  return shuffle(deck);
}

function newRound(): RoundState {
  const deck = makeDeck();
  return {
    phase: "playing",
    playerHand: sortHand(deck.slice(0, 6)),
    friendHand: sortHand(deck.slice(6, 12)),
    drawPile: deck.slice(12),
    board: [],
    openLeft: null,
    openRight: null,
    selected: null,
    turn: "player",
    winner: null,
    endReason: null,
    lastPlacedId: null,
  };
}

function checkBlocked(state: RoundState): RoundState {
  if (state.phase !== "playing") return state;
  if (state.board.length === 0 || state.drawPile.length > 0) return state;
  if (state.playerHand.length === 0 || state.friendHand.length === 0) return state;
  const playerCan = canPlayAny(state.playerHand, state.openLeft, state.openRight);
  const friendCan = canPlayAny(state.friendHand, state.openLeft, state.openRight);
  if (playerCan || friendCan) return state;
  const playerDots = pipTotal(state.playerHand);
  const friendDots = pipTotal(state.friendHand);
  return {
    ...state,
    phase: "over",
    turn: "player",
    winner: playerDots < friendDots ? "player" : friendDots < playerDots ? "friend" : "tie",
    endReason: "blocked",
  };
}

function chooseMove(
  moves: Move[],
  playerHand: Tile[],
  drawPileLeft: number,
  difficulty: Difficulty,
): Move {
  let best = moves[0];
  let bestScore = -Infinity;
  for (const move of moves) {
    const options = listMoves(playerHand, move.nextLeft, move.nextRight).length;
    let score: number;
    if (difficulty === "relaxed") {
      score =
        (options > 0 ? 100 : 0) +
        options * 2 +
        (move.nextLeft !== move.nextRight ? 3 : 0) +
        Math.random() * 4;
      if (drawPileLeft === 0 && options === 0) score -= 2;
    } else {
      score =
        (options === 0 ? 100 : 0) -
        options * 3 +
        (move.tile.a + move.tile.b) * 0.4 +
        Math.random() * 3;
    }
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }
  return best;
}

function friendTurn(state: RoundState, difficulty: Difficulty): RoundState {
  let next = state;

  while (
    next.drawPile.length > 0 &&
    !canPlayAny(next.friendHand, next.openLeft, next.openRight)
  ) {
    const [drawn, ...rest] = next.drawPile;
    next = { ...next, friendHand: sortHand([...next.friendHand, drawn]), drawPile: rest };
  }

  const moves = listMoves(next.friendHand, next.openLeft, next.openRight);
  if (moves.length === 0) {
    return checkBlocked({ ...next, turn: "player", selected: null });
  }

  const move = chooseMove(moves, next.playerHand, next.drawPile.length, difficulty);
  const board = move.end === "left" ? [move.placed, ...next.board] : [...next.board, move.placed];
  const friendHand = next.friendHand.filter((tile) => tile.id !== move.tile.id);
  next = {
    ...next,
    board,
    friendHand,
    openLeft: move.nextLeft,
    openRight: move.nextRight,
    selected: null,
    lastPlacedId: move.tile.id,
  };

  if (friendHand.length === 0) {
    return {
      ...next,
      phase: "over",
      turn: "player",
      winner: "friend",
      endReason: "finished",
    };
  }

  return checkBlocked({ ...next, turn: "player" });
}

function Half({ value }: { value: number }) {
  return (
    <span className="dg-half">
      {PIPS[value].map(([x, y], index) => (
        <span
          key={index}
          className="dg-pip"
          style={{ left: `${x}%`, top: `${y}%`, background: PIP_COLORS[value] }}
        />
      ))}
      {value === 0 ? <span className="dg-zero" /> : null}
    </span>
  );
}

function DominoFace({ a, b }: { a: number; b: number }) {
  return (
    <span className="dg-face">
      <Half value={a} />
      <span className="dg-divider" aria-hidden="true" />
      <Half value={b} />
    </span>
  );
}

type Props = GameProps & { onHome?: () => void; onPlay?: () => void };

export default function Dominoes({ level, onFinish, onHome, onPlay }: Props) {
  const { t, lang } = useApp();
  const [mode, setMode] = useState<"intro" | "playing">("intro");
  const [difficulty, setDifficulty] = useState<Difficulty>(
    level === "easy" ? "relaxed" : "classic",
  );
  const [round, setRound] = useState<RoundState>(newRound);
  const [history, setHistory] = useState<RoundState[]>([]);
  const [notice, setNotice] = useState<Notice>(null);
  const [hint, setHint] = useState<Hint>(null);
  const [drag, setDrag] = useState<{ tileId: number; x: number; y: number; over: Side | null } | null>(
    null,
  );
  const tableRef = useRef<HTMLDivElement>(null);
  const counted = useRef(false);
  const dragMoved = useRef(false);

  const playerStuck = useMemo(() => {
    if (round.board.length === 0) return false;
    return !canPlayAny(round.playerHand, round.openLeft, round.openRight);
  }, [round]);

  const selectedTile = useMemo(
    () => round.playerHand.find((tile) => tile.id === round.selected) ?? null,
    [round.playerHand, round.selected],
  );
  const selectedEnds = useMemo(
    () => (selectedTile ? validEnds(selectedTile, round.openLeft, round.openRight) : []),
    [selectedTile, round.openLeft, round.openRight],
  );

  const dragTile = drag ? round.playerHand.find((tile) => tile.id === drag.tileId) ?? null : null;
  const dragEnds = dragTile ? validEnds(dragTile, round.openLeft, round.openRight) : [];

  const isPlayerTurn = round.phase === "playing" && round.turn === "player";

  useEffect(() => {
    if (mode !== "playing" || round.phase !== "playing" || round.turn !== "friend") return;
    const timer = window.setTimeout(() => {
      setRound((prev) => {
        if (prev.phase !== "playing" || prev.turn !== "friend") return prev;
        return friendTurn(prev, difficulty);
      });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [mode, round.phase, round.turn, difficulty]);

  useEffect(() => {
    if (!hint) return;
    const timer = window.setTimeout(() => setHint(null), 5000);
    return () => window.clearTimeout(timer);
  }, [hint]);

  useEffect(() => {
    const el = tableRef.current?.querySelector<HTMLElement>('[data-dg-last="true"]');
    el?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [round.lastPlacedId]);

  function start() {
    counted.current = false;
    dragMoved.current = false;
    setHistory([]);
    setHint(null);
    setNotice(null);
    setDrag(null);
    setRound(newRound());
    setMode("playing");
    onPlay?.();
  }

  function pushHistory() {
    setHistory((prev) => [...prev, round]);
  }

  function undo() {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setHint(null);
    setNotice(null);
    setDrag(null);
    setRound({ ...previous, turn: "player", selected: null });
  }

  function place(tile: Tile, end: Side) {
    if (!isPlayerTurn) return;
    const move = listMoves([tile], round.openLeft, round.openRight).find(
      (item) => item.end === end,
    );
    if (!move) return;

    pushHistory();
    const board = end === "left" ? [move.placed, ...round.board] : [...round.board, move.placed];
    const playerHand = round.playerHand.filter((item) => item.id !== tile.id);
    let next: RoundState = {
      ...round,
      board,
      playerHand,
      openLeft: move.nextLeft,
      openRight: move.nextRight,
      selected: null,
      lastPlacedId: tile.id,
      turn: "player",
    };
    if (playerHand.length === 0) {
      next = { ...next, phase: "over", winner: "player", endReason: "finished" };
    } else {
      next = checkBlocked({ ...next, turn: "friend" });
    }
    setHint(null);
    setNotice(null);
    setRound(next);
  }

  function startWithTile(tile: Tile) {
    if (!isPlayerTurn) return;
    pushHistory();
    const placed: Placed = { id: tile.id, a: tile.a, b: tile.b };
    const playerHand = round.playerHand.filter((item) => item.id !== tile.id);
    let next: RoundState = {
      ...round,
      board: [placed],
      playerHand,
      openLeft: tile.a,
      openRight: tile.b,
      selected: null,
      lastPlacedId: tile.id,
      turn: "player",
    };
    if (playerHand.length === 0) {
      next = { ...next, phase: "over", winner: "player", endReason: "finished" };
    } else {
      next = checkBlocked({ ...next, turn: "friend" });
    }
    setNotice(null);
    setRound(next);
  }

  function tileClick(tile: Tile) {
    if (dragMoved.current) {
      dragMoved.current = false;
      return;
    }
    if (!isPlayerTurn) return;
    setHint(null);
    setNotice(null);

    if (round.board.length === 0) {
      startWithTile(tile);
      return;
    }

    const ends = validEnds(tile, round.openLeft, round.openRight);
    if (ends.length === 0) {
      setNotice("doesNotFit");
      return;
    }
    if (ends.length === 1) {
      place(tile, ends[0]);
      return;
    }
    setRound({ ...round, selected: tile.id });
  }

  function drawTile() {
    if (!isPlayerTurn || round.drawPile.length === 0 || !playerStuck) return;
    pushHistory();
    const [drawn, ...rest] = round.drawPile;
    const playerHand = sortHand([...round.playerHand, drawn]);
    const fits = canPlayAny([drawn], round.openLeft, round.openRight);
    setRound({
      ...round,
      playerHand,
      drawPile: rest,
      selected: fits ? drawn.id : null,
    });
    setNotice("drew");
    setHint(null);
  }

  function pass() {
    if (!isPlayerTurn || round.drawPile.length > 0 || !playerStuck) return;
    pushHistory();
    setRound(checkBlocked({ ...round, turn: "friend", selected: null }));
    setNotice(null);
    setHint(null);
  }

  function showHint() {
    if (!isPlayerTurn) return;
    setNotice(null);
    if (round.board.length === 0) {
      const tile = round.playerHand[0];
      if (tile) setHint({ kind: "move", tileId: tile.id, end: "right" });
      return;
    }
    if (playerStuck) {
      setHint(round.drawPile.length > 0 ? { kind: "draw" } : { kind: "pass" });
      return;
    }
    const move = listMoves(round.playerHand, round.openLeft, round.openRight)[0];
    if (!move) return;
    setHint({ kind: "move", tileId: move.tile.id, end: move.end });
    setRound({ ...round, selected: move.tile.id });
  }

  function overTable(x: number, y: number): boolean {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    if (!el?.closest(".dg-table")) return false;
    return !el.closest(".dg-rack");
  }

  function dropEndAt(x: number, y: number, tile: Tile): Side | null {
    if (!isPlayerTurn) return null;
    if (!overTable(x, y)) return null;
    if (round.board.length === 0) return "right";

    const ends = validEnds(tile, round.openLeft, round.openRight);
    if (ends.length === 0) return null;

    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const zone = el?.closest("[data-dg-end]") as HTMLElement | null;
    if (zone) {
      const side = zone.dataset.dgEnd as Side;
      if (ends.includes(side)) return side;
    }

    if (ends.length === 1) return ends[0];
    const rect = tableRef.current?.getBoundingClientRect();
    if (!rect) return ends[0];
    const leftZone = zone?.dataset.dgEnd === "left";
    const rightZone = zone?.dataset.dgEnd === "right";
    if (leftZone && ends.includes("left")) return "left";
    if (rightZone && ends.includes("right")) return "right";
    return x < rect.left + rect.width / 2 ? "left" : "right";
  }

  function beginDrag(event: React.PointerEvent<HTMLButtonElement>, tile: Tile) {
    if (!isPlayerTurn) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const startX = event.clientX;
    const startY = event.clientY;
    let active = false;

    const move = (ev: PointerEvent) => {
      if (!active) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 10) return;
        active = true;
        dragMoved.current = true;
        setHint(null);
        setNotice(null);
      }
      ev.preventDefault();
      setDrag({
        tileId: tile.id,
        x: ev.clientX,
        y: ev.clientY,
        over: dropEndAt(ev.clientX, ev.clientY, tile),
      });
    };

    const finish = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", cancel);
      if (!active) return;
      window.setTimeout(() => {
        dragMoved.current = false;
      }, 250);
      const end = dropEndAt(ev.clientX, ev.clientY, tile);
      setDrag(null);
      if (round.board.length === 0) {
        if (overTable(ev.clientX, ev.clientY)) startWithTile(tile);
        return;
      }
      if (end) {
        place(tile, end);
      } else if (overTable(ev.clientX, ev.clientY)) {
        setNotice("wrongEnd");
      }
    };

    const cancel = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", cancel);
      window.setTimeout(() => {
        dragMoved.current = false;
      }, 250);
      setDrag(null);
    };

    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", cancel);
  }

  const resultText =
    round.winner === "tie"
      ? t("dominoTie")
      : round.winner === "player"
        ? round.endReason === "finished"
          ? t("dominoYouFirst")
          : t("dominoYouFewer")
        : round.endReason === "finished"
          ? t("dominoFriendFirst")
          : t("dominoFriendFewer");

  useEffect(() => {
    if (round.phase !== "over" || counted.current) return;
    counted.current = true;
    speak(resultText, lang);
    onFinish(round.winner === "player" ? 1 : 0, 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round.phase]);

  const noticeText =
    notice === "doesNotFit"
      ? t("dominoNoFit")
      : notice === "wrongEnd"
        ? t("dominoWrongEnd")
        : notice === "drew"
          ? t("dominoDrew")
          : hint?.kind === "move"
            ? t("dominoHintTile")
            : hint?.kind === "draw"
              ? t("dominoHintDraw")
              : hint?.kind === "pass"
                ? t("dominoHintPass")
                : "";

  if (mode === "intro") {
    return (
      <div className="card dg-intro">
        <div className="dg-intro-art" aria-hidden="true">
          <Icon name="domino" size={64} />
        </div>
        <p className="dg-intro-text">{t("dominoesIntro")}</p>
        <button
          type="button"
          className="ghost dg-listen"
          onClick={() => speak(t("dominoesIntro"), lang)}
        >
          <Icon name="volume" size={22} /> {t("dominoListen")}
        </button>

        <div className="dg-diff" role="group" aria-label={t("dominoChooseStyle")}>
          <button
            type="button"
            className={difficulty === "relaxed" ? "dg-diff-btn on" : "dg-diff-btn"}
            aria-pressed={difficulty === "relaxed"}
            onClick={() => setDifficulty("relaxed")}
          >
            <span className="dg-diff-name">{t("dominoRelaxed")}</span>
            <span className="dg-diff-desc">{t("dominoRelaxedDesc")}</span>
          </button>
          <button
            type="button"
            className={difficulty === "classic" ? "dg-diff-btn on" : "dg-diff-btn"}
            aria-pressed={difficulty === "classic"}
            onClick={() => setDifficulty("classic")}
          >
            <span className="dg-diff-name">{t("dominoClassic")}</span>
            <span className="dg-diff-desc">{t("dominoClassicDesc")}</span>
          </button>
        </div>

        <button type="button" className="primary dg-start" onClick={start}>
          <Icon name="play" size={22} /> {t("dominoStart")}
        </button>
      </div>
    );
  }

  return (
    <div className="dg-game">
      <div className="dg-top">
        <span className={isPlayerTurn ? "dg-dot mine" : "dg-dot"} aria-hidden="true" />
        <strong>{round.turn === "friend" ? t("dominoFriendThinking") : t("dominoYourTurn")}</strong>
        {round.board.length > 0 ? (
          <span className="dg-ends">
            {t("dominoLeft")}: <b>{round.openLeft}</b>
            <span aria-hidden="true"> · </span>
            {t("dominoRight")}: <b>{round.openRight}</b>
          </span>
        ) : null}
        <div className="dg-actions">
          <button
            type="button"
            className="dg-action"
            onClick={undo}
            disabled={history.length === 0}
          >
            <Icon name="back" size={18} /> {t("undo")}
          </button>
          <button type="button" className="dg-action" onClick={showHint}>
            <Icon name="sparkle" size={18} /> {t("hint")}
          </button>
          <button type="button" className="dg-action" onClick={start}>
            <Icon name="play" size={18} /> {t("dominoNew")}
          </button>
        </div>
      </div>

      <div className="dg-friend">
        <span className="dg-friend-label">{t("dominoFriendTiles")}</span>
        <div className="dg-mini-row" aria-hidden="true">
          {round.friendHand.map((tile) => (
            <span key={tile.id} className="dg-mini" />
          ))}
        </div>
        <span className="dg-count">{round.friendHand.length}</span>
      </div>

      <div
        ref={tableRef}
        className={`dg-table${drag ? " dragging" : ""}`}
        role="group"
        aria-label={`${t("dominoBoardLabel")}. ${t("dominoLeft")} ${
          round.openLeft ?? "-"
        }, ${t("dominoRight")} ${round.openRight ?? "-"}`}
      >
        <span className="dg-table-grid" aria-hidden="true" />

        <div className="dg-board-wrap">
          <div
            className={`dg-zone left${dragEnds.includes("left") ? " valid" : ""}${
              drag?.over === "left" ? " over" : ""
            }`}
            data-dg-end="left"
          >
            <span className="dg-zone-label">{t("dominoDropLeft")}</span>
            <span className="dg-zone-half">
              <Half value={round.openLeft ?? 0} />
            </span>
          </div>

          <div className="dg-board">
            {round.board.length === 0 ? (
              <p className="dg-empty">{t("dominoEmptyBoard")}</p>
            ) : (
              round.board.map((placed) => (
                <span
                  key={placed.id}
                  className="dg-tile board"
                  data-dg-last={placed.id === round.lastPlacedId ? "true" : undefined}
                >
                  <DominoFace a={placed.a} b={placed.b} />
                </span>
              ))
            )}
          </div>

          <div
            className={`dg-zone right${dragEnds.includes("right") ? " valid" : ""}${
              drag?.over === "right" ? " over" : ""
            }`}
            data-dg-end="right"
          >
            <span className="dg-zone-label">{t("dominoDropRight")}</span>
            <span className="dg-zone-half">
              <Half value={round.openRight ?? 0} />
            </span>
          </div>
        </div>

        <section className="dg-rack" aria-label={t("dominoYourTiles")}>
          <h2 className="dg-hand-title">{t("dominoYourTiles")}</h2>
          <div className="dg-hand">
            {round.playerHand.map((tile) => {
              const ends = validEnds(tile, round.openLeft, round.openRight);
              const playable = round.board.length === 0 || ends.length > 0;
              const isSelected = round.selected === tile.id;
              const isHint = hint?.kind === "move" && hint.tileId === tile.id;
              return (
                <button
                  key={tile.id}
                  type="button"
                  className={`dg-tile hand${playable ? "" : " unplayable"}${
                    isSelected ? " selected" : ""
                  }${isHint ? " hint" : ""}`}
                  onClick={() => tileClick(tile)}
                  onPointerDown={(event) => beginDrag(event, tile)}
                  disabled={!isPlayerTurn}
                  aria-pressed={isSelected}
                  aria-label={`${tile.a} – ${tile.b}`}
                >
                  <DominoFace a={tile.a} b={tile.b} />
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <div className="dg-notice" role="status" aria-live="polite">
        {noticeText ||
          (selectedTile && selectedEnds.length > 1 ? t("dominoChooseEnd") : "")}
      </div>

      {selectedTile && selectedEnds.length > 1 && round.board.length > 0 ? (
        <div className="dg-end-choice" role="group" aria-label={t("dominoChooseEnd")}>
          {selectedEnds.map((end) => (
            <button
              key={end}
              type="button"
              className={`dg-end-btn${
                hint?.kind === "move" && hint.tileId === selectedTile.id && hint.end === end
                  ? " hint"
                  : ""
              }`}
              onClick={() => place(selectedTile, end)}
            >
              <span>{end === "left" ? t("dominoLeft") : t("dominoRight")}</span>
              <span className="dg-end-val">
                <Half value={end === "left" ? (round.openLeft ?? 0) : (round.openRight ?? 0)} />
              </span>
            </button>
          ))}
        </div>
      ) : null}

      <div className="dg-draw-row">
        <button
          type="button"
          className={`dg-draw${playerStuck && round.drawPile.length > 0 ? " urgent" : ""}`}
          onClick={drawTile}
          disabled={!isPlayerTurn || round.drawPile.length === 0 || !playerStuck}
        >
          <span className="dg-stack" aria-hidden="true">
            <span className="dg-stack-mini" />
            <span className="dg-stack-mini" />
            <span className="dg-stack-mini" />
          </span>
          <span className="dg-draw-copy">
            <strong>{t("dominoDraw")}</strong>
            <span>
              {t("dominoPile")}: {round.drawPile.length}
            </span>
          </span>
        </button>

        {isPlayerTurn && playerStuck && round.drawPile.length === 0 ? (
          <button
            type="button"
            className={`dg-draw dg-pass${hint?.kind === "pass" ? " hint" : ""}`}
            onClick={pass}
          >
            <Icon name="arrow" size={22} />
            <span>{t("dominoPass")}</span>
          </button>
        ) : null}
      </div>

      {dragTile ? (
        <span
          className="dg-ghost"
          style={{ left: drag?.x, top: drag?.y }}
          aria-hidden="true"
        >
          <span className="dg-tile board">
            <DominoFace a={dragTile.a} b={dragTile.b} />
          </span>
        </span>
      ) : null}

      {round.phase === "over" ? (
        <div className="dg-overlay" role="dialog" aria-modal="true" aria-label={t("dominoRoundOver")}>
          <div className="dg-overlay-card">
            <div className="dg-overlay-icon" aria-hidden="true">
              <Icon name="domino" size={46} />
            </div>
            <h2 className="dg-overlay-title">{t("dominoRoundOver")}</h2>
            <p className="dg-overlay-text">
              {round.endReason === "blocked" ? t("dominoBlocked") : resultText}
            </p>
            {round.endReason === "blocked" ? (
              <p className="dg-overlay-text strong">{resultText}</p>
            ) : null}
            <div className="dg-totals">
              <div className="dg-total">
                <span>{t("dominoYourDots")}</span>
                <b>{pipTotal(round.playerHand)}</b>
              </div>
              <div className="dg-total">
                <span>{t("dominoFriendDots")}</span>
                <b>{pipTotal(round.friendHand)}</b>
              </div>
            </div>
            <div className="dg-overlay-actions">
              <button type="button" className="primary" onClick={start}>
                {t("playAgain")}
              </button>
              <button type="button" onClick={onHome}>
                {t("games")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
