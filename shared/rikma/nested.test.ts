import { describe, expect, it } from "vitest";
import { moveFigure, turnFigure } from "../constellation/table";
import { drawCard, usedIds } from "./cards";
import { canOpenInside, openInside, restartFromScratch } from "./nested";
import {
  addRikmaFigure,
  goNext,
  newRikmaSession,
  setIntention,
  setNotes,
  setOpening,
  setSentence,
  updateRikmaTable,
} from "./session";
import type { FigureKind, RikmaSession } from "./types";

const NOW = 1000;

function rng(seed = 1): () => number {
  let x = seed;
  return () => {
    x = (x * 9301 + 49297) % 233280;
    return x / 233280;
  };
}

function setup(): RikmaSession {
  let s = newRikmaSession("parent", NOW);
  const specs: [string, FigureKind][] = [
    ["קבוצה", "group"],
    ["אבא", "person"],
    ["רעיון", "abstract"],
  ];
  for (const [name, kind] of specs) s = addRikmaFigure(s, name, kind, NOW);
  s = goNext(s, NOW); // placing
  s = updateRikmaTable(
    s,
    t => {
      let next = t;
      s.figures.forEach((f, i) => {
        next = moveFigure(next, f.id, { x: 0.2 + i * 0.25, y: 0.4 });
      });
      return next;
    },
    NOW
  );
  s = goNext(s, NOW); // observing
  return goNext(s, NOW); // adjusting
}

function drawTwice(s: RikmaSession, from: string, to: string): RikmaSession {
  let next = drawCard(s, "view", from, to, NOW, rng(1));
  next = updateRikmaTable(next, t => turnFigure(t, from, 45), NOW + 1);
  return drawCard(next, "view", from, to, NOW + 2, rng(2));
}

describe("rikma nested: canOpenInside", () => {
  it("needs a group figure with two cards on one view key", () => {
    let s = setup();
    const [group, person, idea] = s.figures.map(f => f.id);
    expect(canOpenInside(s, group)).toBe(false); // no cards yet
    // only one card on the key
    s = drawCard(s, "view", group, person, NOW, rng(3));
    expect(canOpenInside(s, group)).toBe(false);
    // a card on the key in the other direction does not make two
    // (use a fresh key: idea -> group)
    const twoOnOther = drawTwice({ ...s, cards: [] }, idea, group);
    expect(canOpenInside(twoOnOther, group)).toBe(true);
    const twoCards = drawTwice(s, group, person);
    expect(canOpenInside(twoCards, group)).toBe(true);
    expect(canOpenInside(twoCards, person)).toBe(false);
  });

  it("refuses person figures and figures with only figure cards", () => {
    let s = setup();
    const [, person] = s.figures.map(f => f.id);
    s = drawCard(s, "view", person, s.figures[0].id, NOW, rng(1));
    s = updateRikmaTable(s, t => turnFigure(t, person, 45), NOW + 1);
    s = drawCard(s, "view", person, s.figures[0].id, NOW + 2, rng(2));
    expect(canOpenInside(s, person)).toBe(false);
    // two figure cards on the group itself still do not allow a view pair
    let g = drawCard(
      setup(),
      "figure",
      s.figures[0].id,
      undefined,
      NOW,
      rng(1)
    );
    g = updateRikmaTable(g, t => turnFigure(t, s.figures[0].id, 45), NOW + 1);
    g = drawCard(g, "figure", s.figures[0].id, undefined, NOW + 2, rng(2));
    expect(canOpenInside(g, s.figures[0].id)).toBe(false);
  });

  it("refuses when the session is already nested or already has a child", () => {
    const s = setup();
    const group = s.figures[0].id;
    const two = drawTwice(s, group, s.figures[1].id);
    expect(canOpenInside({ ...two, parentId: "parent-x" }, group)).toBe(false);
    expect(canOpenInside({ ...two, childId: "child-x" }, group)).toBe(false);
  });
});

describe("rikma nested: openInside", () => {
  it("opens a child with the shared deck and leaves the parent's table alone", () => {
    const base = setup();
    const [group, person] = base.figures.map(f => f.id);
    const parent = drawTwice(base, group, person);
    const snapshot = JSON.stringify({
      table: parent.table,
      cards: parent.cards,
      moves: parent.moves,
      figures: parent.figures,
    });
    const opened = openInside(
      { ...parent, usedCardIds: ["parent-only-card"] },
      group,
      "child-1",
      5000
    );
    expect(opened).not.toBeNull();
    if (!opened) return;
    const { parent: nextParent, child } = opened;
    expect(nextParent.childId).toBe("child-1");
    expect(nextParent.updatedAt).toBe(5000);
    expect(
      JSON.stringify({
        table: nextParent.table,
        cards: nextParent.cards,
        moves: nextParent.moves,
        figures: nextParent.figures,
      })
    ).toBe(snapshot);
    expect(child.id).toBe("child-1");
    expect(child.parentId).toBe(parent.id);
    expect(child.insideOf).toEqual({ figureId: group, name: "קבוצה" });
    expect(child.opening).toBe("explore");
    expect(child.step).toBe("intention");
    expect(child.cards).toEqual([]);
    expect(child.moves).toEqual([]);
    expect(child.usedCardIds).toEqual(
      usedIds({ ...parent, usedCardIds: ["parent-only-card"] })
    );
    expect(child.usedCardIds).toContain("parent-only-card");
    expect(child.usedCardIds.length).toBe(parent.cards.length + 1);
    expect(child.table).toEqual({ placed: [], waiting: [] });
  });

  it("returns null when the group cannot be opened", () => {
    const s = setup();
    const person = s.figures[1].id;
    expect(openInside(s, person, "c", NOW)).toBeNull();
    expect(openInside(s, s.figures[0].id, "c", NOW)).toBeNull(); // no cards
  });
});

describe("rikma nested: restartFromScratch", () => {
  it("keeps opening, intention and figures, and clears the rest", () => {
    let s = setup();
    const [group, person, idea] = s.figures.map(f => f.id);
    s = setOpening(s, "explore", NOW + 1);
    s = setIntention(s, "לחקור את הקבוצה", NOW + 2);
    s = drawTwice(s, group, person);
    s = updateRikmaTable(s, t => turnFigure(t, idea, 90), NOW + 3);
    s = setSentence(s, person, "משפט", NOW + 4);
    s = setNotes(s, "הערות", NOW + 5);
    const restarted = restartFromScratch(
      {
        ...s,
        parentId: "p",
        insideOf: { figureId: "f", name: "x" },
        childId: "c",
      },
      "new-id",
      9000
    );
    expect(restarted.id).toBe("new-id");
    expect(restarted.createdAt).toBe(9000);
    expect(restarted.updatedAt).toBe(9000);
    expect(restarted.step).toBe("intention");
    expect(restarted.opening).toBe("explore");
    expect(restarted.intention).toBe("לחקור את הקבוצה");
    expect(
      restarted.figures.map(f => ({ name: f.name, kind: f.kind }))
    ).toEqual(s.figures.map(f => ({ name: f.name, kind: f.kind })));
    expect(restarted.table.placed).toEqual([]);
    expect(restarted.table.waiting).toHaveLength(3);
    expect(restarted.table.waiting.map(f => f.label)).toEqual(
      s.figures.map(f => f.name)
    );
    expect(restarted.cards).toEqual([]);
    expect(restarted.moves).toEqual([]);
    expect(restarted.sentences).toEqual([]);
    expect(restarted.notes).toBe("");
    expect(restarted.usedCardIds).toEqual([]);
    expect(restarted.parentId).toBeUndefined();
    expect(restarted.insideOf).toBeUndefined();
    expect(restarted.childId).toBeUndefined();
  });
});
