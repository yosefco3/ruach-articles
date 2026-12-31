/**
 * סשן של "ריקמת הרוח": פעולות טהורות על הסשן, בלי מוטציה של הקלט.
 * הזמן מועבר כפרמטר ("now") כדי שהבדיקות יהיו דטרמיניות.
 */
import type { Placement } from "../constellation/types";
import {
  addFigure,
  removeFigure,
  renameFigure,
  type Size,
  type TableState,
} from "../constellation/table";
import {
  RIKMA_MAX_FIGURES,
  RIKMA_NAME_MAX,
  RIKMA_SENTENCE_MAX,
  RIKMA_STEPS,
  type FigureKind,
  type RikmaFigure,
  type RikmaMove,
  type RikmaSession,
  type RikmaStep,
  type Spot,
} from "./types";

const SENTENCE_MAX = RIKMA_SENTENCE_MAX;
const INTENTION_MAX = 200;
const SPOT_EPS = 0.005;

export function newRikmaSession(id: string, now: number): RikmaSession {
  return {
    id,
    createdAt: now,
    updatedAt: now,
    step: "intention",
    opening: "question",
    intention: "",
    figures: [],
    table: { placed: [], waiting: [] },
    tableSize: null,
    initialLayout: [],
    cards: [],
    moves: [],
    sentences: [],
    notes: "",
    usedCardIds: [],
  };
}

const cleanName = (name: string) => name.trim().slice(0, RIKMA_NAME_MAX);

export function addRikmaFigure(
  s: RikmaSession,
  name: string,
  kind: FigureKind,
  now: number = s.updatedAt
): RikmaSession {
  const clean = cleanName(name);
  if (!clean || s.figures.length >= RIKMA_MAX_FIGURES || s.cards.length > 0)
    return s;
  const before = [...s.table.placed, ...s.table.waiting].map(f => f.id);
  const table = addFigure(s.table, "rikma-" + kind, clean);
  const added = [...table.placed, ...table.waiting].find(
    f => !before.includes(f.id)
  );
  if (!added) return s;
  return {
    ...s,
    updatedAt: now,
    table,
    figures: [...s.figures, { id: added.id, name: clean, kind }],
  };
}

export function removeRikmaFigure(
  s: RikmaSession,
  id: string,
  now: number = s.updatedAt
): RikmaSession {
  if (s.cards.length > 0) return s;
  if (!s.figures.some(f => f.id === id)) return s;
  return {
    ...s,
    updatedAt: now,
    table: removeFigure(s.table, id),
    figures: s.figures.filter(f => f.id !== id),
    sentences: s.sentences.filter(x => x.figureId !== id),
  };
}

export function renameRikmaFigure(
  s: RikmaSession,
  id: string,
  name: string,
  now: number = s.updatedAt
): RikmaSession {
  const clean = cleanName(name);
  if (!clean || !s.figures.some(f => f.id === id)) return s;
  return {
    ...s,
    updatedAt: now,
    table: renameFigure(s.table, id, clean),
    figures: s.figures.map(f => (f.id === id ? { ...f, name: clean } : f)),
  };
}

export function figureById(
  s: RikmaSession,
  id: string
): RikmaFigure | undefined {
  return s.figures.find(f => f.id === id);
}

export function spotOf(p: Placement): Spot {
  return { x: p.x, y: p.y, rotation: p.rotation };
}

export function sameSpot(a: Spot, b: Spot): boolean {
  return (
    Math.abs(a.x - b.x) <= SPOT_EPS &&
    Math.abs(a.y - b.y) <= SPOT_EPS &&
    a.rotation === b.rotation
  );
}

export function spotsOf(s: RikmaSession, ids: string[]): Record<string, Spot> {
  const out: Record<string, Spot> = {};
  for (const id of ids) {
    const p = s.table.placed.find(f => f.id === id);
    if (p) out[id] = spotOf(p);
  }
  return out;
}

const stepIndex = (step: RikmaStep) => RIKMA_STEPS.indexOf(step);

export function updateRikmaTable(
  s: RikmaSession,
  change: (t: TableState) => TableState,
  now: number
): RikmaSession {
  if (
    s.step === "intention" ||
    s.step === "observing" ||
    s.step === "closing" ||
    s.step === "saved"
  )
    return s;
  const next = change(s.table);
  if (s.step === "adjusting") {
    return {
      ...s,
      updatedAt: now,
      table: next,
      moves: recordMoves(s.moves, s.table.placed, next.placed),
    };
  }
  return { ...s, updatedAt: now, table: next };
}

export function recordMoves(
  moves: RikmaMove[],
  before: Placement[],
  after: Placement[]
): RikmaMove[] {
  const result = [...moves];
  for (const p of after) {
    const prev = before.find(b => b.id === p.id);
    if (!prev) continue;
    const from = spotOf(prev);
    const to = spotOf(p);
    if (sameSpot(from, to)) continue;
    const last = result[result.length - 1];
    if (last && last.figureId === p.id) {
      if (sameSpot(last.from, to)) result.pop();
      else result[result.length - 1] = { ...last, to };
    } else {
      result.push({ figureId: p.id, from, to });
    }
  }
  return result;
}

export function canGoNext(s: RikmaSession): boolean {
  switch (s.step) {
    case "intention":
      return s.figures.length >= 2;
    case "placing":
      return s.figures.length >= 2 && s.table.waiting.length === 0;
    case "observing":
    case "adjusting":
    case "closing":
      return true;
    case "saved":
      return false;
  }
}

export function goNext(s: RikmaSession, now: number): RikmaSession {
  if (!canGoNext(s)) return s;
  const next = RIKMA_STEPS[stepIndex(s.step) + 1];
  if (!next) return s;
  return {
    ...s,
    updatedAt: now,
    step: next,
    ...(s.step === "placing"
      ? { initialLayout: s.table.placed.map(p => ({ ...p })) }
      : {}),
  };
}

export function canGoBack(s: RikmaSession): boolean {
  switch (s.step) {
    case "placing":
      return true;
    case "observing":
      return s.cards.length === 0;
    case "adjusting":
    case "closing":
      return true;
    case "intention":
    case "saved":
      return false;
  }
}

export function goBack(s: RikmaSession, now: number): RikmaSession {
  if (!canGoBack(s)) return s;
  const prev = RIKMA_STEPS[stepIndex(s.step) - 1];
  if (!prev) return s;
  return { ...s, updatedAt: now, step: prev };
}

export function setOpening(
  s: RikmaSession,
  opening: "question" | "explore",
  now: number = s.updatedAt
): RikmaSession {
  if (s.opening === opening) return s;
  return { ...s, updatedAt: now, opening };
}

export function setIntention(
  s: RikmaSession,
  text: string,
  now: number = s.updatedAt
): RikmaSession {
  const intention = text.slice(0, INTENTION_MAX);
  if (intention === s.intention) return s;
  return { ...s, updatedAt: now, intention };
}

export function setNotes(
  s: RikmaSession,
  text: string,
  now: number = s.updatedAt
): RikmaSession {
  if (text === s.notes) return s;
  return { ...s, updatedAt: now, notes: text };
}

export function setTableSize(
  s: RikmaSession,
  size: Size | null,
  now: number = s.updatedAt
): RikmaSession {
  if (
    size === s.tableSize ||
    (size &&
      s.tableSize &&
      size.width === s.tableSize.width &&
      size.height === s.tableSize.height)
  )
    return s;
  return { ...s, updatedAt: now, tableSize: size };
}

export function setSentence(
  s: RikmaSession,
  figureId: string,
  text: string,
  now: number = s.updatedAt
): RikmaSession {
  const cut = text.slice(0, SENTENCE_MAX);
  if (cut.trim() === "") {
    if (!s.sentences.some(x => x.figureId === figureId)) return s;
    return {
      ...s,
      updatedAt: now,
      sentences: s.sentences.filter(x => x.figureId !== figureId),
    };
  }
  const exists = s.sentences.some(x => x.figureId === figureId);
  return {
    ...s,
    updatedAt: now,
    sentences: exists
      ? s.sentences.map(x =>
          x.figureId === figureId ? { ...x, text: cut } : x
        )
      : [...s.sentences, { figureId, text: cut }],
  };
}
