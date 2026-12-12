import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ALL_CARDS,
  FIGURES,
  MOVEMENTS,
  RESOURCES,
  SENTENCES,
  SPREADS,
  deal,
  getCard,
  getSpread,
  shuffled,
} from "./index";

const PUBLIC_DIR = path.resolve(import.meta.dirname, "../../client/public");

describe("constellation cards", () => {
  it("has the full deck of 80 cards, with unique ids", () => {
    const groups = [
      [FIGURES, "figure", 20],
      [MOVEMENTS, "movement", 25],
      [RESOURCES, "resource", 15],
      [SENTENCES, "sentence", 20],
    ] as const;
    for (const [cards, group, count] of groups) {
      expect(cards, group).toHaveLength(count);
      expect(cards.every(c => c.group === group)).toBe(true);
    }
    expect(ALL_CARDS).toHaveLength(80);
    expect(new Set(ALL_CARDS.map(c => c.id)).size).toBe(ALL_CARDS.length);
  });

  it("gives every card a plain sentence, a systemic text and 2-3 questions", () => {
    for (const card of ALL_CARDS) {
      expect(card.plain.length, card.id).toBeGreaterThan(10);
      expect(card.systemic.length, card.id).toBeGreaterThan(40);
      expect(card.reflection.length, card.id).toBeGreaterThanOrEqual(2);
      expect(card.reflection.length, card.id).toBeLessThanOrEqual(3);
      for (const q of card.reflection) expect(q, card.id).toMatch(/\?$/);
    }
  });

  it("keeps the writing rules: no em dash and no exclamation mark", () => {
    for (const card of ALL_CARDS) {
      const text = [
        card.title,
        card.plain,
        card.systemic,
        ...card.reflection,
      ].join(" ");
      expect(text, card.id).not.toMatch(/[—–!]/);
    }
  });

  it("has an image file for every illustrated card", () => {
    for (const card of ALL_CARDS.filter(c => c.group !== "sentence")) {
      expect(card.image, card.id).toBe(`/constellation-cards/${card.id}.webp`);
      expect(fs.existsSync(path.join(PUBLIC_DIR, card.image!)), card.id).toBe(
        true
      );
    }
  });

  it("keeps the sentences as text cards without an image", () => {
    for (const card of SENTENCES) expect(card.image, card.id).toBeUndefined();
  });

  it("keeps the table crop of every figure inside its 2:3 image", () => {
    for (const { id, focus } of FIGURES) {
      expect(focus, id).toBeDefined();
      const half = focus!.size / 2;
      expect(focus!.x - half, id).toBeGreaterThanOrEqual(0);
      expect(focus!.x + half, id).toBeLessThanOrEqual(1);
      expect(focus!.y - half, id).toBeGreaterThanOrEqual(0);
      expect(focus!.y + half, id).toBeLessThanOrEqual(1.5);
    }
  });

  it("finds a card by id", () => {
    expect(getCard("mother")?.title).toBe("אמא");
    expect(getCard("nope")).toBeUndefined();
  });
});

describe("constellation spreads", () => {
  const figureIds = new Set(FIGURES.map(c => c.id));

  it("has the 7 spreads of the spec, with unique ids", () => {
    expect(SPREADS.map(s => s.id)).toEqual([
      "free",
      "mother",
      "father",
      "parents",
      "partnership",
      "money-work",
      "lineage",
    ]);
  });

  it("uses only figure cards, each once per spread", () => {
    for (const s of SPREADS) {
      const ids = [...s.requiredFigures, ...s.optionalFigures];
      expect(new Set(ids).size, s.id).toBe(ids.length);
      for (const id of ids)
        expect(figureIds.has(id), `${s.id}/${id}`).toBe(true);
    }
  });

  it("puts the user on the table in every spread but the free one", () => {
    for (const s of SPREADS)
      expect(s.requiredFigures.includes("self"), s.id).toBe(s.id !== "free");
    expect(getSpread("lineage")?.requiredFigures).toHaveLength(7);
    expect(getSpread("nope")).toBeUndefined();
  });

  it("guides every step and keeps the writing rules", () => {
    for (const s of SPREADS) {
      const texts = [
        s.plain,
        s.intentionPrompt,
        s.intentionExample,
        ...Object.values(s.guidance),
      ];
      expect(Object.keys(s.guidance), s.id).toEqual([
        "placing",
        "observing",
        "adjusting",
        "closing",
      ]);
      for (const t of texts) {
        expect(t.length, s.id).toBeGreaterThan(10);
        expect(t, s.id).not.toMatch(/[—–!]/);
      }
    }
  });
});

describe("constellation draw", () => {
  const items = ["a", "b", "c", "d", "e"];

  it("shuffles a copy and keeps every item", () => {
    const out = shuffled(items);
    expect([...out].sort()).toEqual(items);
    expect(items).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("is driven by the injected rng", () => {
    // rng=0 מחליף כל פעם עם האיבר הראשון
    expect(shuffled(items, () => 0)).toEqual(["b", "c", "d", "e", "a"]);
  });

  it("deals without repeats while the deck lasts", () => {
    expect(new Set(deal(items, 5)).size).toBe(5);
    expect(deal(items, 0)).toEqual([]);
  });

  it("reshuffles when there are more figures than cards", () => {
    const out = deal(items, 12);
    expect(out).toHaveLength(12);
    expect(new Set(out.slice(0, 5)).size).toBe(5);
    expect(new Set(out.slice(5, 10)).size).toBe(5);
  });

  it("rejects bad counts and an empty deck", () => {
    expect(() => deal(items, -1)).toThrow();
    expect(() => deal(items, 1.5)).toThrow();
    expect(() => deal([], 1)).toThrow();
  });
});
