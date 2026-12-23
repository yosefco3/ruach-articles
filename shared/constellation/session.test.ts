import { describe, expect, it } from "vitest";
import {
  CLOSING_PAGES,
  MOVEMENTS,
  RESOURCES,
  SENTENCES,
  addFigure,
  canGoBack,
  canGoNext,
  changeSpread,
  getSpread,
  goBack,
  goNext,
  hasContent,
  moveFigure,
  newSession,
  pickSentence,
  redrawResource,
  redrawSentence,
  removeFigure,
  saidSentences,
  sentenceFor,
  sentenceTargetsLeft,
  upgradeSession,
  type ConstellationSession,
} from "./index";

/** מחולל דטרמיניסטי (mulberry32). */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lineage = getSpread("lineage")!;
const free = getSpread("free")!;

/** מניח את כל הדמויות שמחכות. */
function placeAll(s: ConstellationSession): ConstellationSession {
  let table = s.table;
  table.waiting.forEach((w, i) => {
    table = moveFigure(table, w.id, {
      x: 0.1 + (i % 5) * 0.2,
      y: 0.1 * (i + 1),
    });
  });
  return { ...s, table };
}

const atPlacing = (spread = lineage, seed = 1) => {
  const rng = seeded(seed);
  let s = newSession(spread, 1000, rng);
  s = goNext({ ...s, intention: "שושלת" }, rng);
  return { s, rng };
};

const idOf = (s: ConstellationSession, cardId: string) =>
  s.table.placed.find(p => p.cardId === cardId)!.id;

describe("constellation session", () => {
  it("walks the whole lineage session to saved, checking step and page", () => {
    const rng = seeded(7);
    let s = newSession(lineage, 1000, rng);
    expect([s.step, s.page]).toEqual(["intention", 0]);
    s = goNext(s, rng);
    expect([s.step, s.page]).toEqual(["placing", 0]);
    s = goNext(placeAll(s), rng);
    expect([s.step, s.page]).toEqual(["observing", 0]);
    for (let page = 1; page <= 7; page++) {
      s = goNext(s, rng);
      expect([s.step, s.page]).toEqual(["observing", page]);
    }
    s = goNext(s, rng);
    expect([s.step, s.page]).toEqual(["adjusting", 0]);
    s = goNext(s, rng);
    expect([s.step, s.page]).toEqual(["closing", 0]);
    s = goNext(s, rng); // "אמרתי": נשארות דמויות, ולכן אותו מסך
    expect([s.step, s.page]).toEqual(["closing", 0]);
    for (let page = 1; page < CLOSING_PAGES; page++) {
      s = goNext(s, rng);
      expect([s.step, s.page]).toEqual(["closing", page]);
    }
    s = goNext(s, rng);
    expect([s.step, s.page]).toEqual(["saved", 0]);
    expect(canGoNext(s)).toBe(false);
    expect(goNext(s, rng)).toBe(s);
  });

  it("cannot go next from placing with no placed figure", () => {
    const { s } = atPlacing();
    expect(s.table.placed).toHaveLength(0);
    expect(canGoNext(s)).toBe(false);
    expect(canGoNext(placeAll(s))).toBe(true);
  });

  it("deals every placed figure a distinct movement card, kept after back and forward", () => {
    const { s, rng } = atPlacing();
    const observing = goNext(placeAll(s), rng);
    const ids = observing.table.placed.map(p => p.movementCardId);
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every(id => MOVEMENTS.some(m => m.id === id))).toBe(true);

    const back = goBack(observing, rng);
    expect(back.step).toBe("placing");
    const again = goNext(back, seeded(999));
    expect(again.table.placed.map(p => p.movementCardId)).toEqual(ids);
  });

  it("keeps initialLayout as first placed while figures move in adjusting", () => {
    const rng = seeded(3);
    let s = goNext(placeAll(atPlacing(lineage, 3).s), rng);
    const original = s.initialLayout;
    expect(original).toEqual(s.table.placed);
    while (s.step === "observing") s = goNext(s, rng);
    expect(s.step).toBe("adjusting");
    s = {
      ...s,
      table: moveFigure(s.table, s.table.placed[0].id, { x: 0.9, y: 0.9 }),
    };
    expect(s.initialLayout).toEqual(original);
    expect(s.table.placed).not.toEqual(original);
  });

  it("goBack from adjusting lands on the last figure, sets finalLayout and deals to a new figure", () => {
    const rng = seeded(5);
    let s = goNext(placeAll(atPlacing(lineage, 5).s), rng);
    while (s.step === "observing") s = goNext(s, rng);
    const added = addFigure(s.table, "aunt");
    const newId = added.waiting[0].id;
    s = { ...s, table: moveFigure(added, newId, { x: 0.5, y: 0.5 }) };
    expect(
      s.table.placed.find(p => p.id === newId)!.movementCardId
    ).toBeUndefined();

    s = goBack(s, rng);
    expect([s.step, s.page]).toEqual(["observing", 8]);
    expect(s.finalLayout).toEqual(s.table.placed);
    expect(s.finalLayout).toHaveLength(8);
    const ids = s.table.placed.map(p => p.movementCardId);
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(8);

    while (s.page > 0) s = goBack(s, rng);
    expect([s.step, s.page]).toEqual(["observing", 0]);
    expect(canGoBack(s)).toBe(false);
    expect(goBack(s, rng)).toBe(s);
  });

  it("keeps waiting figures through every step", () => {
    const rng = seeded(11);
    let s = goNext(newSession(lineage, 1, rng), rng);
    s = { ...s, table: addFigure(s.table, "aunt", "דודה") };
    s = placeAll(s);
    // placeAll מניח גם את הדמות הנוספת, לכן מחזירים אותה להמתנה
    const extra = s.table.placed.find(p => p.cardId === "aunt")!;
    s = {
      ...s,
      table: {
        placed: s.table.placed.filter(p => p !== extra),
        waiting: [{ id: extra.id, cardId: extra.cardId, label: extra.label }],
      },
    };
    const waiting = s.table.waiting;
    expect(waiting).toHaveLength(1);
    while (s.step !== "saved") {
      s = goNext(s, rng);
      expect(s.table.waiting).toEqual(waiting);
    }
    s = { ...s, step: "closing", page: 0 };
    expect(goBack(s, rng).table.waiting).toEqual(waiting);
  });

  it("draws sentence and resource once on entering closing and keeps them after back and forward", () => {
    const rng = seeded(21);
    let s = goNext(placeAll(atPlacing(lineage, 21).s), rng);
    while (s.step !== "closing") {
      expect(s.sentences).toEqual([]);
      expect(s.resourceCardId).toBeUndefined();
      s = goNext(s, rng);
    }
    expect(s.sentences).toHaveLength(1);
    expect(SENTENCES.some(c => c.id === s.sentences[0].cardId)).toBe(true);
    expect(RESOURCES.some(c => c.id === s.resourceCardId)).toBe(true);
    const { sentences, resourceCardId } = s;

    const back = goBack(s, rng);
    expect(back.step).toBe("adjusting");
    const again = goNext(back, seeded(12345));
    expect(again.sentences).toEqual(sentences);
    expect(again.resourceCardId).toBe(resourceCardId);
    expect(again.finalLayout).toEqual(again.table.placed);
  });

  it("redraw never returns the current sentence or resource", () => {
    let s: ConstellationSession = {
      ...atPlacing().s,
      sentences: [{ cardId: SENTENCES[0].id }],
      resourceCardId: RESOURCES[0].id,
    };
    const rngs = [() => 0, () => 0.999, ...[1, 2, 3, 4, 5].map(seeded)];
    for (const rng of rngs)
      for (let i = 0; i < 20; i++) {
        const sentence = redrawSentence(s, rng);
        expect(sentence.sentences).toHaveLength(1);
        expect(sentence.sentences[0].cardId).not.toBe(s.sentences[0].cardId);
        const resource = redrawResource(s, rng);
        expect(resource.resourceCardId).not.toBe(s.resourceCardId);
        s = {
          ...s,
          sentences: sentence.sentences,
          resourceCardId: resource.resourceCardId,
        };
      }
  });

  /** שושלת במסך המשפט. */
  const atSentence = (seed: number) => {
    const rng = seeded(seed);
    let s = goNext(placeAll(atPlacing(lineage, seed).s), rng);
    while (s.step !== "closing") s = goNext(s, rng);
    return {
      s,
      rng,
      mother: idOf(s, "mother"),
      father: idOf(s, "father"),
    };
  };

  it("sentenceFor retargets an unsaid sentence and keeps its card", () => {
    const { s, rng, mother, father } = atSentence(30);
    expect(sentenceFor(s, mother, rng)).toBe(s);
    expect(sentenceFor(s, father, rng).sentences).toEqual([
      { targetId: father, cardId: s.sentences[0].cardId },
    ]);
  });

  it("sentenceFor adds a sentence with an unused card after one was said", () => {
    const { s, mother, father } = atSentence(31);
    const said = goNext(s);
    for (const rng of [() => 0, () => 0.999, seeded(1)]) {
      const [first, second] = sentenceFor(said, father, rng).sentences;
      expect(first).toEqual({ ...s.sentences[0], said: true });
      expect(first.targetId).toBe(mother);
      expect(second.targetId).toBe(father);
      expect(second.said).toBeUndefined();
      expect(second.cardId).not.toBe(first.cardId);
    }
  });

  it("sentenceFor brings a figure's sentence back and drops the unsaid one", () => {
    const { s, rng, mother, father } = atSentence(32);
    const two = sentenceFor(goNext(s, rng), father, rng);
    const back = sentenceFor(two, mother, rng);
    expect(back.sentences).toEqual([{ ...s.sentences[0], said: true }]);

    const both = goNext(two, rng);
    const swapped = sentenceFor(both, mother, rng);
    expect(swapped.sentences).toEqual([...both.sentences].reverse());
  });

  it("redraw and pick clear said and keep the target", () => {
    const { s, rng, mother } = atSentence(33);
    const said = goNext(s, rng);
    expect(saidSentences(said)).toHaveLength(1);
    for (const changed of [
      redrawSentence(said, rng),
      pickSentence(said, SENTENCES[3].id),
    ]) {
      expect(changed.sentences).toHaveLength(1);
      expect(changed.sentences[0].targetId).toBe(mother);
      expect(changed.sentences[0].said).toBeUndefined();
      expect(saidSentences(changed)).toEqual([]);
    }
  });

  it("stays on the sentence page while figures are left, and moves on after the last", () => {
    let { s, rng } = atSentence(34);
    const others = sentenceTargetsLeft(s);
    expect(others).toHaveLength(6);
    for (const [i, p] of others.entries()) {
      s = goNext(sentenceFor(s, p.id, rng), rng);
      expect(s.page).toBe(i < others.length - 1 ? 0 : 1);
    }
    expect(saidSentences(s)).toHaveLength(6);
    expect(sentenceTargetsLeft(s)).toEqual([]);
  });

  it("moves on from the sentence page when the sentence was already said", () => {
    const { s, rng } = atSentence(35);
    const said = goNext(s, rng);
    expect(said.page).toBe(0);
    const next = goNext(said, rng);
    expect(next.page).toBe(1);
    expect(next.sentences).toEqual(said.sentences);
  });

  it("targets mother by default in lineage, and drops the sentence of a removed figure", () => {
    const { s, rng, mother, father } = atSentence(8);
    expect(s.sentences[0].targetId).toBe(mother);

    const two = goNext(sentenceFor(goNext(s, rng), father, rng), rng);
    const back = goBack(two, rng);
    expect(goNext(back, rng).sentences).toEqual(two.sentences);

    const without = { ...back, table: removeFigure(back.table, father) };
    expect(goNext(without, rng).sentences).toEqual([two.sentences[0]]);

    const onlyFather = goBack(sentenceFor(s, father, rng), rng);
    const removed = {
      ...onlyFather,
      table: removeFigure(onlyFather.table, father),
    };
    const fresh = goNext(removed, rng).sentences;
    expect(fresh).toHaveLength(1);
    expect(fresh[0].targetId).toBe(mother);
    expect(fresh[0].said).toBeUndefined();
  });

  it("has no sentence target when only self is on the table", () => {
    const rng = seeded(9);
    let s = goNext(newSession(free, 1, rng), rng);
    const added = addFigure(s.table, "self");
    s = {
      ...s,
      table: moveFigure(added, added.waiting[0].id, { x: 0.5, y: 0.5 }),
    };
    while (s.step !== "closing") s = goNext(s, rng);
    expect(s.sentences).toHaveLength(1);
    expect(s.sentences[0].targetId).toBeUndefined();
    expect(goNext(s, rng).page).toBe(1);
  });

  it("upgrades a session stored with one sentence, and leaves a new one alone", () => {
    const { sentences, ...base } = atSentence(36).s;
    const old = {
      ...base,
      sentenceCardIds: [SENTENCES[1].id],
      sentenceTargetId: "p1",
    };
    const entry = { targetId: "p1", cardId: SENTENCES[1].id };
    const upgrade = (patch: Partial<ConstellationSession>) =>
      upgradeSession({ ...old, ...patch } as unknown as ConstellationSession);

    expect(upgrade({}).sentences).toEqual([entry]);
    expect(upgrade({ page: 1 }).sentences).toEqual([{ ...entry, said: true }]);
    const saved = upgrade({ step: "saved", page: 0 });
    expect(saved.sentences).toEqual([{ ...entry, said: true }]);
    expect(saved).not.toHaveProperty("sentenceCardIds");
    expect(saved).not.toHaveProperty("sentenceTargetId");

    const current = { ...base, sentences };
    expect(upgradeSession(current)).toBe(current);
  });

  it("changeSpread keeps placed figures and does not duplicate a placed card", () => {
    const rng = seeded(4);
    let s = goNext(newSession(lineage, 1, rng), rng);
    // רק "אני" ואמא מונחות, השאר מחכות
    for (const cardId of ["self", "mother"]) {
      const w = s.table.waiting.find(f => f.cardId === cardId)!;
      s = { ...s, table: moveFigure(s.table, w.id, { x: 0.5, y: 0.5 }) };
    }
    const placedBefore = s.table.placed;
    expect(changeSpread(s, lineage)).toBe(s);

    const father = changeSpread(s, getSpread("father")!);
    expect(father.spreadId).toBe("father");
    expect(father.table.placed).toEqual(placedBefore);
    const all = [...father.table.placed, ...father.table.waiting].map(
      f => f.cardId
    );
    expect(all.filter(c => c === "self")).toHaveLength(1);
    expect(all.filter(c => c === "father")).toHaveLength(1);
    expect(father.table.waiting.map(w => w.cardId)).toEqual(["father"]);

    const mother = changeSpread(s, getSpread("mother")!);
    expect(mother.table.placed).toEqual(placedBefore);
    expect(mother.table.waiting).toEqual([]);
  });

  it("hasContent: false for a new session, true after text, feeling or a placed figure", () => {
    const s = newSession(lineage, 1, seeded(1));
    expect(hasContent(s)).toBe(false);
    expect(hasContent({ ...s, intention: "   " })).toBe(false);
    expect(hasContent({ ...s, intention: "כוונה" })).toBe(true);
    expect(hasContent({ ...s, feeling: { before: 4, after: null } })).toBe(
      true
    );
    const w = s.table.waiting[0];
    expect(
      hasContent({ ...s, table: moveFigure(s.table, w.id, { x: 0.5, y: 0.5 }) })
    ).toBe(true);
  });

  it("survives a JSON round trip", () => {
    const rng = seeded(13);
    let s = goNext(placeAll(atPlacing(lineage, 13).s), rng);
    while (s.step !== "saved") s = goNext(s, rng);
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
    const fresh = newSession(lineage, 5, rng);
    expect(JSON.parse(JSON.stringify(fresh))).toEqual(fresh);
  });
});
