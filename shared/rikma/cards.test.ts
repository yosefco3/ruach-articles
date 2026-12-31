import { describe, expect, it } from "vitest";
import { moveFigure, turnFigure } from "../constellation/table";
import { CARDS } from "../tarot/cards";
import {
  canDraw,
  cardKey,
  cardsOfKey,
  drawCard,
  usedIds,
  viewPairs,
} from "./cards";
import {
  addRikmaFigure,
  goNext,
  newRikmaSession,
  updateRikmaTable,
} from "./session";
import type { RikmaSession } from "./types";

const NOW = 1000;

// LCG דטרמיניסטי לבדיקות
function makeRng(seed = 1): () => number {
  let x = seed;
  return () => {
    x = (x * 9301 + 49297) % 233280;
    return x / 233280;
  };
}

function session4(id = "s1", usedCardIds: string[] = []): RikmaSession {
  let s = newRikmaSession(id, NOW);
  const kinds = ["person", "group", "abstract", "person"] as const;
  "אבגד".split("").forEach((name, i) => {
    s = addRikmaFigure(s, name, kinds[i], NOW);
  });
  s = goNext(s, NOW); // placing
  s = updateRikmaTable(
    s,
    t => {
      let next = t;
      s.figures.forEach((f, i) => {
        next = moveFigure(next, f.id, { x: 0.2 + i * 0.2, y: 0.3 });
      });
      return next;
    },
    NOW
  );
  s = goNext(s, NOW); // observing
  s = goNext(s, NOW); // adjusting
  return { ...s, usedCardIds };
}

interface Key {
  kind: "figure" | "view";
  from: string;
  to?: string;
}

function allKeys(s: RikmaSession): Key[] {
  const ids = s.figures.map(f => f.id);
  const keys: Key[] = ids.map(from => ({ kind: "figure" as const, from }));
  for (const from of ids)
    for (const to of ids)
      if (from !== to) keys.push({ kind: "view", from, to });
  return keys;
}

/** מסובב את הדמות המשתתפת כדי לאפשר קלף שני לאותו מפתח. */
function turnFrom(
  s: RikmaSession,
  from: string,
  angle: number,
  now: number
): RikmaSession {
  return updateRikmaTable(s, t => turnFigure(t, from, angle), now);
}

describe("rikma cards: keys and listing", () => {
  it("builds keys for figure and directed view", () => {
    expect(cardKey("figure", "p1")).toBe("figure:p1");
    expect(cardKey("view", "p1", "p2")).toBe("view:p1>p2");
    expect(cardKey("view", "p2", "p1")).toBe("view:p2>p1");
  });

  it("sorts cards of a key by seq and concatenates used ids", () => {
    let s = session4();
    const [a, b] = s.figures.map(f => f.id);
    s = drawCard(s, "view", a, b, NOW, makeRng(3));
    s = turnFrom(s, a, 45, NOW + 1);
    s = drawCard(s, "view", a, b, NOW + 2, makeRng(5));
    const key = cardKey("view", a, b);
    const cards = cardsOfKey(s, key);
    expect(cards.map(c => c.seq)).toEqual([1, 2]);
    expect(cards[0].cardId).not.toBe(cards[1].cardId);
    expect(usedIds(s)).toEqual([
      ...s.usedCardIds,
      s.cards[0].cardId,
      s.cards[1].cardId,
    ]);
    const withParent: RikmaSession = { ...s, usedCardIds: ["major-00"] };
    expect(usedIds(withParent)[0]).toBe("major-00");
  });

  it("groups view cards into directed pairs, sorted by seq", () => {
    let s = session4();
    const [a, b] = s.figures.map(f => f.id);
    s = drawCard(s, "figure", a, undefined, NOW, makeRng(1));
    s = drawCard(s, "view", a, b, NOW + 1, makeRng(2));
    s = turnFrom(s, a, 45, NOW + 2);
    s = drawCard(s, "view", a, b, NOW + 3, makeRng(4));
    s = drawCard(s, "view", b, a, NOW + 4, makeRng(6));
    const pairs = viewPairs(s);
    expect(pairs).toHaveLength(2);
    expect(pairs[0]).toMatchObject({ from: a, to: b });
    expect(pairs[0].cards.map(c => c.seq)).toEqual([1, 2]);
    expect(pairs[1]).toMatchObject({ from: b, to: a });
    expect(pairs[1].cards).toHaveLength(1);
  });
});

describe("rikma cards: canDraw", () => {
  it("blocks outside observing and adjusting", () => {
    const adj = session4();
    for (const step of ["intention", "placing", "closing", "saved"] as const) {
      const s = { ...adj, step };
      expect(canDraw(s, "figure", s.figures[0].id)).toEqual({
        ok: false,
        reason: "step",
      });
    }
    expect(canDraw(adj, "figure", adj.figures[0].id)).toEqual({ ok: true });
  });

  it("blocks while a figure waits, before checking ids", () => {
    let s = session4();
    const placedId = s.figures[0].id;
    const last = s.table.placed[s.table.placed.length - 1];
    s = {
      ...s,
      table: {
        placed: s.table.placed.slice(0, -1),
        waiting: [{ id: last.id, cardId: last.cardId, label: last.label }],
      },
    };
    expect(s.table.waiting).toHaveLength(1);
    expect(canDraw(s, "figure", placedId)).toEqual({
      ok: false,
      reason: "not-placed",
    });
    expect(canDraw(s, "view", placedId, s.figures[1].id)).toEqual({
      ok: false,
      reason: "not-placed",
    });
  });

  it("blocks unknown figures and same/self views", () => {
    const s = session4();
    const [a, b] = s.figures.map(f => f.id);
    expect(canDraw(s, "figure", "p99")).toEqual({
      ok: false,
      reason: "unknown",
    });
    expect(canDraw(s, "view", a, "p99")).toEqual({
      ok: false,
      reason: "unknown",
    });
    expect(canDraw(s, "view", a, a)).toEqual({ ok: false, reason: "same" });
    expect(canDraw(s, "view", a)).toEqual({ ok: false, reason: "same" });
    expect(b).toBeTruthy();
  });

  it("allows a second card only after a move or a turn of an involved figure", () => {
    let s = session4();
    const [a, b, c] = s.figures.map(f => f.id);
    // figure card
    s = drawCard(s, "figure", a, undefined, NOW, makeRng(7));
    expect(canDraw(s, "figure", a)).toEqual({ ok: false, reason: "no-move" });
    // moving another figure changes nothing
    s = updateRikmaTable(s, t => moveFigure(t, c, { x: 0.9, y: 0.9 }), NOW + 1);
    expect(canDraw(s, "figure", a)).toEqual({ ok: false, reason: "no-move" });
    s = turnFrom(s, a, 45, NOW + 2);
    expect(canDraw(s, "figure", a)).toEqual({ ok: true });
    s = drawCard(s, "figure", a, undefined, NOW + 3, makeRng(8));
    expect(canDraw(s, "figure", a)).toEqual({ ok: false, reason: "limit" });
    // view card: either figure moving/turning opens the second card
    s = drawCard(s, "view", a, b, NOW + 4, makeRng(9));
    expect(canDraw(s, "view", a, b)).toEqual({ ok: false, reason: "no-move" });
    s = updateRikmaTable(s, t => moveFigure(t, b, { x: 0.8, y: 0.6 }), NOW + 5);
    expect(canDraw(s, "view", a, b)).toEqual({ ok: true });
    s = drawCard(s, "view", a, b, NOW + 6, makeRng(10));
    expect(canDraw(s, "view", a, b)).toEqual({ ok: false, reason: "limit" });
    // the other direction is a separate key
    expect(canDraw(s, "view", b, a)).toEqual({ ok: true });
  });

  it("blocks drawing in placing and closing", () => {
    let s = session4();
    const [a, b] = s.figures.map(f => f.id);
    const placing = { ...s, step: "placing" as const };
    expect(drawCard(placing, "figure", a, undefined, NOW, makeRng(1))).toBe(
      placing
    );
    const closing = { ...s, step: "closing" as const };
    expect(drawCard(closing, "view", a, b, NOW, makeRng(1))).toBe(closing);
  });

  it("blocks when all 78 ids are used", () => {
    const s = session4(
      "s1",
      CARDS.map(c => c.id)
    );
    expect(canDraw(s, "figure", s.figures[0].id)).toEqual({
      ok: false,
      reason: "deck",
    });
  });
});

describe("rikma cards: drawCard", () => {
  it("appends a card with seq, step and the spots of the involved figures", () => {
    let s = session4();
    const [a, b] = s.figures.map(f => f.id);
    const obs = { ...s, step: "observing" as const };
    const drawn = drawCard(obs, "view", a, b, NOW + 5, makeRng(11));
    expect(drawn.cards).toHaveLength(1);
    const card = drawn.cards[0];
    expect(card).toMatchObject({
      kind: "view",
      from: a,
      to: b,
      seq: 1,
      at: NOW + 5,
      step: "observing",
    });
    expect(typeof card.cardId).toBe("string");
    expect(card.spots[a]).toEqual({
      x: s.table.placed[0].x,
      y: s.table.placed[0].y,
      rotation: s.table.placed[0].rotation,
    });
    expect(card.spots[b]).toBeDefined();
    expect(drawn.updatedAt).toBe(NOW + 5);
    const figCard = drawCard(
      drawn,
      "figure",
      a,
      undefined,
      NOW + 6,
      makeRng(12)
    );
    expect(figCard.cards[1].to).toBeUndefined();
    expect(Object.keys(figCard.cards[1].spots)).toEqual([a]);
  });

  it("draws 78 distinct cards from a deck shared across sessions", () => {
    let s = session4("s1");
    const seen: string[] = [];
    let used: string[] = [];
    let sessionIndex = 0;
    while (seen.length < CARDS.length) {
      if (sessionIndex > 0) s = session4(`s${sessionIndex + 1}`, used);
      const rng = makeRng(100 + sessionIndex);
      const angles = new Map<string, number>();
      for (const key of allKeys(s)) {
        for (let seq = 0; seq < 2 && seen.length < CARDS.length; seq++) {
          if (seq === 1) {
            const nextAngle = (angles.get(key.from) ?? 90) + 45;
            angles.set(key.from, nextAngle);
            s = turnFrom(s, key.from, nextAngle, NOW + seen.length);
          }
          const before = usedIds(s);
          s = drawCard(s, key.kind, key.from, key.to, NOW + seen.length, rng);
          const card = s.cards[s.cards.length - 1];
          expect(before).not.toContain(card.cardId);
          seen.push(card.cardId);
        }
        if (seen.length >= CARDS.length) break;
      }
      used = usedIds(s);
      sessionIndex++;
      if (sessionIndex > 5) break;
    }
    expect(seen).toHaveLength(CARDS.length);
    expect(new Set(seen).size).toBe(CARDS.length);
    const valid = new Set(CARDS.map(c => c.id));
    for (const id of seen) expect(valid.has(id)).toBe(true);
  });

  it("a child session never repeats parent cards", () => {
    let parent = session4("parent");
    const rng = makeRng(21);
    for (const key of allKeys(parent).slice(0, 5)) {
      parent = drawCard(parent, key.kind, key.from, key.to, NOW, rng);
    }
    const parentIds = usedIds(parent);
    expect(parentIds).toHaveLength(5);
    const child = session4("child", parentIds);
    const drawn = drawCard(
      child,
      "figure",
      child.figures[0].id,
      undefined,
      NOW,
      rng
    );
    expect(drawn.cards).toHaveLength(1);
    expect(parentIds).not.toContain(drawn.cards[0].cardId);
  });
});
