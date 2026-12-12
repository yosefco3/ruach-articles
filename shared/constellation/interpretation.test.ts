import { describe, expect, it } from "vitest";
import { goNext, newSession, setFigureNote } from "./session";
import { getSpread } from "./index";
import { addFigure, moveFigure, renameFigure } from "./table";
import { interpretationRequest } from "./interpretation";
import type { ConstellationSession } from "./types";

/** סשן שהסתיים, עם טקסט אישי בכל שדה שאפשר לכתוב בו. */
function privateSession(): ConstellationSession {
  let s = newSession(getSpread("lineage")!, 1);
  s = { ...s, intention: "סוד-כוונה", feeling: { before: 4, after: 6 } };
  s = goNext(s);
  s = { ...s, table: addFigure(s.table, "brother", "") };
  for (const f of s.table.waiting) {
    let table = moveFigure(s.table, f.id, { x: 0.5, y: 0.5 });
    table = renameFigure(table, f.id, `סוד-שם-${f.id}`);
    s = { ...s, table };
  }
  s = { ...s, tableSize: { width: 390.4, height: 620.2 } };
  while (s.step !== "adjusting") {
    const figure = s.table.placed[s.page - 1];
    if (s.step === "observing" && figure)
      s = setFigureNote(s, figure.id, "סוד-הערה");
    s = goNext(s);
  }
  const moved = s.table.placed[0].id;
  s = { ...s, table: moveFigure(s.table, moved, { x: 0.1, y: 0.9 }) };
  while (s.step !== "saved") s = goNext(s);
  return {
    ...s,
    adjustedSize: { width: 390, height: 540 },
    notes: "סוד-סיכום",
    lateNotes: [{ at: 1, text: "סוד-מאוחר" }],
    aiInterpretation: "סוד-פירוש",
  };
}

describe("interpretationRequest", () => {
  const session = privateSession();
  const request = interpretationRequest(session);

  it("leaves every personal word on the device", () => {
    // הבדיקה שווה משהו רק אם הסוד באמת נמצא בכל שדה חופשי של הסשן
    const own = JSON.stringify(session);
    for (const secret of ["כוונה", "שם-p1", "הערה", "סיכום"])
      expect(own).toContain(`סוד-${secret}`);
    expect(JSON.stringify(request)).not.toContain("סוד");
    expect(JSON.stringify(request)).not.toMatch(/[֐-׿]/);
  });

  it("sends only the known fields", () => {
    expect(Object.keys(request).sort()).toEqual([
      "after",
      "before",
      "resourceCardId",
      "sentenceCardId",
      "sizeAfter",
      "sizeBefore",
      "spreadId",
    ]);
    for (const figure of [...request.before, ...request.after])
      expect(
        Object.keys(figure)
          .filter(k => k !== "movementCardId")
          .sort()
      ).toEqual(["cardId", "n", "rotation", "x", "y"]);
  });

  it("does not confuse a removed figure with a new one that got its id", () => {
    const [first, ...rest] = session.finalLayout;
    const swapped = interpretationRequest({
      ...session,
      finalLayout: [...rest, { ...first, cardId: "uninvited" }],
    });
    const numbers = swapped.before.map(f => f.n);
    expect(numbers).not.toContain(swapped.after.at(-1)!.n);
  });

  it("stays inside what the server accepts", () => {
    const many = Array.from({ length: 60 }, (_, i) => ({
      ...session.finalLayout[0],
      id: `x${i}`,
    }));
    const r = interpretationRequest({
      ...session,
      tableSize: { width: 0, height: 40 },
      finalLayout: many,
    });
    expect(r.sizeBefore).toEqual({ width: 100, height: 100 });
    expect(r.after).toHaveLength(40);
  });

  it("keeps the same number for a figure before and after it moved", () => {
    expect(request.sizeBefore).toEqual({ width: 390, height: 620 });
    expect(request.sizeAfter).toEqual({ width: 390, height: 540 });
    expect(request.after.map(f => [f.n, f.cardId])).toEqual(
      request.before.map(f => [f.n, f.cardId])
    );
    expect(request.after[0]).toMatchObject({ x: 0.1, y: 0.9 });
    expect(request.before[0]).toMatchObject({ x: 0.5, y: 0.5 });
  });
});
