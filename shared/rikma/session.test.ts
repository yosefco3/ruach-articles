import { describe, expect, it } from "vitest";
import { moveFigure, turnFigure } from "../constellation/table";
import {
  addRikmaFigure,
  canGoBack,
  canGoNext,
  figureById,
  goBack,
  goNext,
  newRikmaSession,
  recordMoves,
  removeRikmaFigure,
  renameRikmaFigure,
  sameSpot,
  setIntention,
  setNotes,
  setOpening,
  setSentence,
  setTableSize,
  spotOf,
  spotsOf,
  updateRikmaTable,
} from "./session";
import { RIKMA_NAME_MAX, RIKMA_SENTENCE_MAX, type RikmaSession } from "./types";

const NOW = 1000;

function withTwoFigures(): RikmaSession {
  let s = newRikmaSession("s1", NOW);
  s = addRikmaFigure(s, "אבא", "person", NOW);
  s = addRikmaFigure(s, "אמא", "group", NOW);
  return s;
}

function placed(): RikmaSession {
  let s = withTwoFigures();
  s = goNext(s, NOW); // placing
  const [a, b] = s.figures.map(f => f.id);
  s = updateRikmaTable(
    s,
    t =>
      turnFigure(
        moveFigure(moveFigure(t, a, { x: 0.2, y: 0.3 }), b, { x: 0.7, y: 0.4 }),
        a,
        90
      ),
    NOW
  );
  return s;
}

function observing(): RikmaSession {
  return goNext(placed(), NOW);
}

function adjusting(): RikmaSession {
  return goNext(observing(), NOW);
}

describe("rikma session", () => {
  it("starts empty at intention with a question", () => {
    const s = newRikmaSession("x", 42);
    expect(s).toEqual({
      id: "x",
      createdAt: 42,
      updatedAt: 42,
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
    });
  });

  it("adds figures: trims, cuts to 24, refuses empty and a fifth", () => {
    let s = newRikmaSession("s", NOW);
    expect(addRikmaFigure(s, "   ", "person", NOW)).toBe(s);
    s = addRikmaFigure(s, "  " + "א".repeat(30) + "  ", "person", NOW + 1);
    expect(s.figures).toHaveLength(1);
    expect(s.figures[0].name).toHaveLength(RIKMA_NAME_MAX);
    expect(s.figures[0].kind).toBe("person");
    expect(s.updatedAt).toBe(NOW + 1);
    expect(s.table.waiting).toHaveLength(1);
    s = addRikmaFigure(s, "ב", "group", NOW);
    s = addRikmaFigure(s, "ג", "abstract", NOW);
    s = addRikmaFigure(s, "ד", "person", NOW);
    expect(s.figures).toHaveLength(4);
    const same = addRikmaFigure(s, "ה", "person", NOW);
    expect(same).toBe(s);
    expect(same.figures).toHaveLength(4);
    expect(s.table.waiting).toHaveLength(4);
    // figure id matches the placement id on the table
    const ids = new Set(s.table.waiting.map(f => f.id));
    for (const f of s.figures) expect(ids.has(f.id)).toBe(true);
  });

  it("never mutates the input", () => {
    const s = withTwoFigures();
    const snapshot = JSON.stringify(s);
    addRikmaFigure(s, "ג", "person", NOW);
    removeRikmaFigure(s, s.figures[0].id, NOW);
    renameRikmaFigure(s, s.figures[0].id, "אחר", NOW);
    setOpening(s, "explore", NOW);
    setIntention(s, "שאלה", NOW);
    expect(JSON.stringify(s)).toBe(snapshot);
  });

  it("removes a figure with its sentence", () => {
    let s = withTwoFigures();
    const [a, b] = s.figures.map(f => f.id);
    s = setSentence(s, a, "משהו", NOW);
    s = removeRikmaFigure(s, a, NOW + 1);
    expect(s.figures.map(f => f.id)).toEqual([b]);
    expect(s.table.waiting.map(f => f.id)).toEqual([b]);
    expect(s.sentences).toEqual([]);
    expect(s.updatedAt).toBe(NOW + 1);
  });

  it("renames a figure with the same trimming", () => {
    let s = withTwoFigures();
    const id = s.figures[0].id;
    s = renameRikmaFigure(s, id, "  סבתא רחל  ", NOW + 1);
    expect(s.figures[0].name).toBe("סבתא רחל");
    expect(s.table.waiting[0].label).toBe("סבתא רחל");
    expect(figureById(s, id)?.name).toBe("סבתא רחל");
    expect(renameRikmaFigure(s, id, "   ", NOW)).toBe(s);
    expect(renameRikmaFigure(s, "nope", "x", NOW)).toBe(s);
    const long = renameRikmaFigure(s, id, "א".repeat(40), NOW);
    expect(long.figures[0].name).toHaveLength(RIKMA_NAME_MAX);
  });

  it("blocks add and remove once a card was drawn", () => {
    let s = withTwoFigures();
    const withCard: RikmaSession = {
      ...s,
      cards: [
        {
          cardId: "major-00",
          kind: "figure",
          from: s.figures[0].id,
          seq: 1,
          at: NOW,
          step: "observing",
          spots: {},
        },
      ],
    };
    expect(addRikmaFigure(withCard, "ג", "person", NOW)).toBe(withCard);
    expect(removeRikmaFigure(withCard, s.figures[0].id, NOW)).toBe(withCard);
    s = withCard;
    expect(s.figures).toHaveLength(2);
  });

  it("compares spots within 0.005 and exact rotation", () => {
    const a = { x: 0.2, y: 0.3, rotation: 90 };
    const b = { x: 0.204, y: 0.296, rotation: 90 };
    const c = { x: 0.2, y: 0.3, rotation: 45 };
    expect(sameSpot(a, b)).toBe(true);
    expect(sameSpot(a, { x: 0.2, y: 0.31, rotation: 90 })).toBe(false);
    expect(sameSpot(a, c)).toBe(false);
    const s = placingSession();
    expect(spotOf(s.table.placed[0])).toEqual({
      x: s.table.placed[0].x,
      y: s.table.placed[0].y,
      rotation: s.table.placed[0].rotation,
    });
    expect(Object.keys(spotsOf(s, [s.figures[0].id, "missing"]))).toEqual([
      s.figures[0].id,
    ]);
  });

  it("updates the table only in placing and adjusting", () => {
    const s = placingSession();
    const changed = updateRikmaTable(
      s,
      t => moveFigure(t, s.figures[0].id, { x: 0.5, y: 0.5 }),
      NOW + 5
    );
    expect(changed.table.placed[0]).toMatchObject({ x: 0.5, y: 0.5 });
    expect(changed.updatedAt).toBe(NOW + 5);
    for (const step of [
      "intention",
      "observing",
      "closing",
      "saved",
    ] as const) {
      const locked = { ...s, step };
      expect(updateRikmaTable(locked, t => t, NOW)).toBe(locked);
    }
    const adj = adjusting();
    const moved = updateRikmaTable(
      adj,
      t => moveFigure(t, adj.figures[0].id, { x: 0.5, y: 0.5 }),
      NOW + 9
    );
    expect(moved.table.placed[0]).toMatchObject({ x: 0.5, y: 0.5 });
    expect(moved.moves).toHaveLength(1);
    expect(moved.updatedAt).toBe(NOW + 9);
  });

  it("records moves and merges consecutive moves of one figure", () => {
    const s = placingSession();
    const [a, b] = s.figures.map(f => f.id);
    const start = s.table.placed;
    const p = (id: string, x: number, y: number) => ({
      ...start.find(f => f.id === id)!,
      x,
      y,
    });
    let moves = recordMoves([], start, start);
    expect(moves).toEqual([]);
    const after1 = [p(a, 0.4, 0.4), start[1]];
    moves = recordMoves(moves, start, after1);
    expect(moves).toHaveLength(1);
    expect(moves[0]).toMatchObject({
      figureId: a,
      from: { x: start[0].x, y: start[0].y },
      to: { x: 0.4, y: 0.4 },
    });
    // same figure again: replaces `to`
    const after2 = [p(a, 0.6, 0.6), start[1]];
    moves = recordMoves(moves, after1, after2);
    expect(moves).toHaveLength(1);
    expect(moves[0].to).toMatchObject({ x: 0.6, y: 0.6 });
    expect(moves[0].from).toMatchObject({ x: start[0].x, y: start[0].y });
    // a different figure starts a new move
    const after3 = [p(a, 0.6, 0.6), p(b, 0.3, 0.3)];
    moves = recordMoves(moves, after2, after3);
    expect(moves.map(m => m.figureId)).toEqual([a, b]);
    // back to the original spot drops the last move
    const after4 = [p(a, 0.6, 0.6), start[1]];
    moves = recordMoves(moves, after3, after4);
    expect(moves.map(m => m.figureId)).toEqual([a]);
  });

  it("records adjusting moves without merging non-adjacent moves of one figure", () => {
    const s = placingSession();
    const [a, b] = s.figures.map(f => f.id);
    const before = s.table.placed;
    const after = before.map(f => ({ ...f }));
    const moves = recordMoves(
      [],
      before,
      after.map(f => (f.id === a ? { ...f, rotation: 45 } : f))
    );
    expect(moves).toHaveLength(1);
    expect(moves[0].to.rotation).toBe(45);
    expect(moves[0].figureId).toBe(a);
    expect(b).toBeTruthy();
  });

  it("walks the steps forward and copies initialLayout when leaving placing", () => {
    let s = newRikmaSession("s", NOW);
    expect(canGoNext(s)).toBe(false);
    s = withTwoFigures();
    expect(canGoNext(s)).toBe(true);
    s = goNext(s, NOW + 1);
    expect(s.step).toBe("placing");
    expect(canGoNext(s)).toBe(false); // figures wait on the table
    s = goNext(s, NOW + 2);
    expect(s.step).toBe("placing"); // unchanged when blocked
    const placedS = placed();
    expect(canGoNext(placedS)).toBe(true);
    const obs = goNext(placedS, NOW + 3);
    expect(obs.step).toBe("observing");
    expect(obs.initialLayout).toEqual(placedS.table.placed);
    expect(obs.initialLayout).not.toBe(placedS.table.placed);
    expect(obs.initialLayout[0]).not.toBe(placedS.table.placed[0]);
    expect(obs.updatedAt).toBe(NOW + 3);
    const adj = goNext(obs, NOW + 4);
    expect(adj.step).toBe("adjusting");
    const closing = goNext(adj, NOW + 5);
    expect(closing.step).toBe("closing");
    const saved = goNext(closing, NOW + 6);
    expect(saved.step).toBe("saved");
    expect(canGoNext(saved)).toBe(false);
    expect(goNext(saved, NOW + 7)).toBe(saved);
  });

  it("goes back according to the rules (observing only without cards)", () => {
    let s = newRikmaSession("s", NOW);
    expect(canGoBack(s)).toBe(false);
    expect(goBack(s, NOW)).toBe(s);
    s = withTwoFigures();
    expect(canGoNext(s)).toBe(true);
    const placingStep = { ...s, step: "placing" as const };
    expect(canGoBack(placingStep)).toBe(true);
    expect(goBack(placingStep, NOW + 1).step).toBe("intention");
    const obs = observing();
    expect(canGoBack(obs)).toBe(true);
    const withCard: RikmaSession = {
      ...obs,
      cards: [
        {
          cardId: "major-00",
          kind: "figure",
          from: obs.figures[0].id,
          seq: 1,
          at: NOW,
          step: "observing",
          spots: {},
        },
      ],
    };
    expect(canGoBack(withCard)).toBe(false);
    expect(goBack(withCard, NOW)).toBe(withCard);
    const adj = adjusting();
    expect(canGoBack(adj)).toBe(true);
    expect(goBack(adj, NOW + 2).step).toBe("observing");
    const closing = { ...adj, step: "closing" as const };
    expect(canGoBack(closing)).toBe(true);
    expect(goBack(closing, NOW + 3).step).toBe("adjusting");
    const saved = { ...adj, step: "saved" as const };
    expect(canGoBack(saved)).toBe(false);
    expect(goBack(saved, NOW)).toBe(saved);
  });

  it("sets opening, intention (200 max), notes and table size", () => {
    let s = newRikmaSession("s", NOW);
    s = setOpening(s, "explore", NOW + 1);
    expect(s.opening).toBe("explore");
    expect(s.updatedAt).toBe(NOW + 1);
    s = setIntention(s, "א".repeat(250), NOW + 2);
    expect(s.intention).toHaveLength(200);
    expect(s.updatedAt).toBe(NOW + 2);
    s = setNotes(s, "הערה", NOW + 3);
    expect(s.notes).toBe("הערה");
    expect(s.updatedAt).toBe(NOW + 3);
    s = setTableSize(s, { width: 390, height: 684 }, NOW + 4);
    expect(s.tableSize).toEqual({ width: 390, height: 684 });
    expect(s.updatedAt).toBe(NOW + 4);
  });

  it("sets one sentence per figure, cut to 140, empty removes", () => {
    let s = withTwoFigures();
    const [a, b] = s.figures.map(f => f.id);
    s = setSentence(s, a, "א".repeat(200), NOW + 1);
    expect(s.sentences).toHaveLength(1);
    expect(s.sentences[0].text).toHaveLength(RIKMA_SENTENCE_MAX);
    expect(s.updatedAt).toBe(NOW + 1);
    s = setSentence(s, a, "משפט קצר", NOW + 2);
    expect(s.sentences).toEqual([{ figureId: a, text: "משפט קצר" }]);
    s = setSentence(s, b, "עוד משפט", NOW + 3);
    expect(s.sentences).toHaveLength(2);
    s = setSentence(s, a, "", NOW + 4);
    expect(s.sentences).toEqual([{ figureId: b, text: "עוד משפט" }]);
    expect(s.updatedAt).toBe(NOW + 4);
  });
});

function placingSession(): RikmaSession {
  let s = withTwoFiguresInPlacing();
  return s;
}

function withTwoFiguresInPlacing(): RikmaSession {
  let s = newRikmaSession("s1", NOW);
  s = addRikmaFigure(s, "אבא", "person", NOW);
  s = addRikmaFigure(s, "אמא", "group", NOW);
  s = goNext(s, NOW);
  const [a, b] = s.figures.map(f => f.id);
  return updateRikmaTable(
    s,
    t =>
      turnFigure(
        moveFigure(moveFigure(t, a, { x: 0.2, y: 0.3 }), b, { x: 0.7, y: 0.4 }),
        a,
        90
      ),
    NOW
  );
}
