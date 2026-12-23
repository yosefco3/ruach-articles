import { describe, expect, it } from "vitest";
import { getCard } from "./index";
import type { TableFact } from "./describe";
import { factLines as inWords } from "./facts";
import type { Placement } from "./types";

const factLines = (facts: TableFact[], placed: Placement[]) =>
  inWords(facts, placed, p => p.label ?? getCard(p.cardId)!.title);

const figure = (id: string, cardId: string, label?: string): Placement => ({
  id,
  cardId,
  label,
  x: 0.5,
  y: 0.5,
  rotation: 0,
});
const me = figure("p1", "self");
const mother = figure("p2", "mother");
const father = figure("p3", "father", "אבא דוד");
const all = [me, mother, father];

describe("factLines", () => {
  const line = (fact: TableFact, placed = all) => factLines([fact], placed)[0];

  it("speaks to the user, whichever side of the fact they are on", () => {
    expect(line({ type: "looksAt", from: "p1", to: "p2" })).toBe(
      "המבט שלך פונה אל אמא."
    );
    expect(line({ type: "looksAt", from: "p2", to: "p1" })).toBe(
      "המבט של אמא פונה אליך."
    );
    expect(line({ type: "mutual", a: "p2", b: "p1" })).toBe(
      "המבט שלך והמבט של אמא נפגשים."
    );
    expect(line({ type: "between", id: "p2", a: "p3", b: "p1" })).toBe(
      "על הקו שבינך ובין אבא דוד: אמא."
    );
    expect(line({ type: "between", id: "p1", a: "p2", b: "p3" })).toBe(
      "על הקו שבין אמא ובין אבא דוד: אתה."
    );
    expect(line({ type: "far", id: "p3" })).toBe(
      "הדמות הכי רחוקה מהאחרות: אבא דוד."
    );
  });

  it("says a gaze into the gap between two is toward both, the user first", () => {
    expect(line({ type: "looksToward", from: "p3", to: ["p2", "p1"] })).toBe(
      "המבט של אבא דוד פונה לכיוון שלך ושל אמא."
    );
    expect(line({ type: "looksToward", from: "p1", to: ["p2", "p3"] })).toBe(
      "המבט שלך פונה לכיוון של אמא ושל אבא דוד."
    );
  });

  it("mentions only who stands behind the user", () => {
    expect(line({ type: "behind", id: "p1", behind: ["p2", "p3"] })).toBe(
      "מאחוריך: אמא ואבא דוד."
    );
    expect(line({ type: "behind", id: "p2", behind: ["p1"] })).toBeUndefined();
  });

  it("joins the figures no one looks at into one line", () => {
    const unseen = (...ids: string[]) =>
      factLines(
        ids.map(id => ({ type: "unseen", id }) as const),
        all
      );
    expect(unseen("p1", "p2")).toEqual(["איש לא מסתכל עליך ועל אמא."]);
    expect(unseen("p1", "p2", "p3")).toEqual([
      "אף דמות לא מסתכלת על דמות אחרת.",
    ]);
  });

  it("names who is looked at when the list of the unseen is long", () => {
    const big = [...all, figure("p4", "brother"), figure("p5", "sister")];
    const facts = ["p1", "p3", "p4", "p5"].map(
      id => ({ type: "unseen", id }) as const
    );
    expect(factLines(facts, big)).toEqual([
      "איש לא מסתכל עליך.",
      "המבטים פונים רק אל אמא.",
    ]);
  });

  it("puts the user first and stays short on a full table", () => {
    const many: TableFact[] = [
      ...Array.from(
        { length: 8 },
        () => ({ type: "looksAt", from: "p2", to: "p3" }) as const
      ),
      { type: "looksAt", from: "p3", to: "p1" },
    ];
    const lines = factLines(many, all);
    expect(lines).toHaveLength(5);
    expect(lines[0]).toBe("המבט של אבא דוד פונה אליך.");
  });
});
