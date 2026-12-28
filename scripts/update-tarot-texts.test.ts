import { describe, expect, it } from "vitest";
import { planUpdates, type LiveRow, type SeedCard } from "./update-tarot-texts";

const card = (id: string, summary: string, html: string): SeedCard => ({ id, summary, interpretationHtml: html });
const row = (cardId: string, summary: string, interpretation: string): LiveRow => ({ cardId, summary, interpretation });

describe("planUpdates", () => {
  const base = [card("a", "ישן", "<p>ישן</p>"), card("b", "קבוע", "<p>קבוע</p>"), card("c", "ישן", "<p>ישן</p>")];
  const next = [card("a", "חדש", "<p>חדש</p>"), card("b", "קבוע", "<p>קבוע</p>"), card("c", "ישן", "<p>חדש</p>")];

  it("updates a card whose live text equals the base", () => {
    const live = [row("a", "ישן", "<p>ישן</p>"), row("b", "קבוע", "<p>קבוע</p>"), row("c", "ישן", "<p>ישן</p>")];
    const plan = planUpdates(base, next, live);
    expect(plan.updates).toEqual([
      { cardId: "a", summary: "חדש", interpretation: "<p>חדש</p>" },
      { cardId: "c", summary: "ישן", interpretation: "<p>חדש</p>" },
    ]);
    expect(plan.already).toEqual([]);
    expect(plan.edited).toEqual([]);
  });

  it("never touches a card that did not change in the seed file", () => {
    const live = [row("a", "ישן", "<p>ישן</p>"), row("b", "נערך באתר", "<p>אחר</p>"), row("c", "ישן", "<p>ישן</p>")];
    const plan = planUpdates(base, next, live);
    expect(plan.updates.map((u) => u.cardId)).toEqual(["a", "c"]);
    expect(plan.edited).toEqual([]);
  });

  it("leaves alone a card that was edited on the live site", () => {
    const live = [row("a", "ישן", "<p>נערך בדף הניהול</p>"), row("c", "ישן", "<p>ישן</p>")];
    const plan = planUpdates(base, next, live);
    expect(plan.edited).toEqual(["a"]);
    expect(plan.updates.map((u) => u.cardId)).toEqual(["c"]);
  });

  it("reports a card that is already current, and one with no row", () => {
    const live = [row("a", "חדש", "<p>חדש</p>")];
    const plan = planUpdates(base, next, live);
    expect(plan.already).toEqual(["a"]);
    expect(plan.missing).toEqual(["c"]);
    expect(plan.updates).toEqual([]);
  });

  it("fails when the base file lacks a card", () => {
    expect(() => planUpdates([card("a", "x", "y")], next, [])).toThrow(/not in the base/);
  });
});
