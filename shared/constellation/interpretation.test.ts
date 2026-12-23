import { describe, expect, it } from "vitest";
import { goNext, newSession, saidSentences, setFigureNote } from "./session";
import { SENTENCES, getSpread } from "./index";
import { addFigure, moveFigure, renameFigure } from "./table";
import {
  MAX_SENT_INTENTION,
  MAX_SENT_NOTE,
  interpretationRequest,
} from "./interpretation";
import type { ConstellationSession } from "./types";

/** סשן שהסתיים, עם טקסט אישי בכל שדה שאפשר לכתוב בו. */
function privateSession(): ConstellationSession {
  let s = newSession(getSpread("lineage")!, 1);
  s = { ...s, intention: "נשלח-כוונה", feeling: { before: 4, after: 6 } };
  s = goNext(s);
  s = { ...s, table: addFigure(s.table, "brother", "") };
  for (const f of s.table.waiting) {
    let table = moveFigure(s.table, f.id, { x: 0.5, y: 0.5 });
    table = renameFigure(table, f.id, `סבתא רחל ${f.id}`);
    s = { ...s, table };
  }
  s = { ...s, tableSize: { width: 390.4, height: 620.2 } };
  while (s.step !== "adjusting") {
    const figure = s.table.placed[s.page - 1];
    if (s.step === "observing" && figure)
      s = setFigureNote(s, figure.id, "נשלח-הערה");
    s = goNext(s);
  }
  const moved = s.table.placed[0].id;
  s = { ...s, table: moveFigure(s.table, moved, { x: 0.1, y: 0.9 }) };
  while (s.step !== "saved") s = goNext(s);
  const said = new Set(s.sentences.map(e => e.cardId));
  const unsaid = SENTENCES.find(c => !said.has(c.id))!.id;
  return {
    ...s,
    sentences: [...s.sentences, { cardId: unsaid }],
    adjustedSize: { width: 390, height: 540 },
    notes: "סוד-סיכום",
    lateNotes: [{ at: 1, text: "סוד-מאוחר" }],
    aiInterpretation: "סוד-פירוש",
  };
}

describe("interpretationRequest", () => {
  const session = privateSession();
  const request = interpretationRequest(session);

  it("sends what was written, said and felt during the session", () => {
    expect(request.intention).toBe("נשלח-כוונה");
    expect(request.after.map(f => f.note)).toContain("נשלח-הערה");
    expect(request.before.some(f => "note" in f)).toBe(false);
    expect(request.feeling).toEqual({ before: 4, after: 6 });
    const [said] = saidSentences(session);
    const target = session.finalLayout.find(p => p.id === said.targetId)!;
    const sent = request.after.find(f => f.cardId === target.cardId)!;
    expect(request.sentences).toEqual([{ cardId: said.cardId, to: sent.n }]);
  });

  it("leaves names, closing notes and unsaid sentences on the device", () => {
    // הבדיקה שווה משהו רק אם הסוד באמת נמצא בסשן
    const own = JSON.stringify(session);
    const unsaid = session.sentences.at(-1)!.cardId;
    const secrets = ["סבתא רחל", "סוד-סיכום", "סוד-מאוחר", "סוד-פירוש", unsaid];
    for (const secret of secrets) {
      expect(own).toContain(secret);
      expect(JSON.stringify(request)).not.toContain(secret);
    }
  });

  it("cuts long texts and omits empty ones", () => {
    const withTexts = (intention: string, note: string) =>
      interpretationRequest({
        ...session,
        intention,
        finalLayout: session.finalLayout.map(p => ({ ...p, note })),
        sentences: [],
        feeling: { before: null, after: null },
      });
    const long = withTexts("א".repeat(600), "ב".repeat(2500));
    expect(long.intention).toHaveLength(MAX_SENT_INTENTION);
    expect(long.after[0].note).toHaveLength(MAX_SENT_NOTE);
    const empty = withTexts("  ", " ");
    for (const key of ["intention", "sentences", "feeling"])
      expect(empty).not.toHaveProperty(key);
    expect(empty.after[0]).not.toHaveProperty("note");
  });

  it("sends only the known fields", () => {
    expect(Object.keys(request).sort()).toEqual([
      "after",
      "before",
      "feeling",
      "intention",
      "resourceCardId",
      "sentences",
      "sizeAfter",
      "sizeBefore",
      "spreadId",
    ]);
    for (const figure of [...request.before, ...request.after])
      expect(
        Object.keys(figure)
          .filter(k => k !== "movementCardId" && k !== "note")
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
