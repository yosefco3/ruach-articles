import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  getSpread,
  goNext,
  moveFigure,
  newSession,
  renameFigure,
  turnFigure,
  type ConstellationSession,
} from "@shared/constellation";
import {
  deleteSession,
  findFinishedSession,
  findOpenSession,
  saveSession,
} from "./store";

const lineage = getSpread("lineage")!;

/** שושלת באמצע ההצבה: שלוש דמויות על השולחן וארבע מחכות. */
function midPlacing(): ConstellationSession {
  let s = goNext({ ...newSession(lineage, 1000), intention: "מאיפה הדאגה" });
  for (const [i, f] of s.table.waiting.slice(0, 3).entries())
    s = { ...s, table: moveFigure(s.table, f.id, { x: i / 3, y: 0.25 }) };
  const { id } = s.table.placed[0];
  return {
    ...s,
    table: renameFigure(turnFigure(s.table, id, 135), id, "סבא יוסף"),
  };
}

describe("constellation session store", () => {
  beforeEach(async () => {
    for (let s = await findOpenSession(); s; s = await findOpenSession())
      await deleteSession(s.id);
  });

  it("has nothing to resume on a new device", async () => {
    expect(await findOpenSession()).toBeUndefined();
  });

  it("brings back a session closed in the middle of placing, waiting figures included", async () => {
    const session = midPlacing();
    await saveSession(session);
    const back = await findOpenSession();
    expect(back).toEqual(session);
    expect(back!.table.placed).toHaveLength(3);
    expect(back!.table.waiting).toHaveLength(4);
  });

  it("keeps the movement cards that were dealt", async () => {
    const session = goNext(midPlacing());
    await saveSession(session);
    const cards = (s: ConstellationSession) =>
      s.table.placed.map(p => p.movementCardId);
    expect(cards((await findOpenSession())!)).toEqual(cards(session));
    expect(cards(session).every(Boolean)).toBe(true);
  });

  it("offers the latest unfinished session, and never a finished one", async () => {
    const older = { ...midPlacing(), updatedAt: 1 };
    const newer = { ...midPlacing(), updatedAt: 2 };
    const done = { ...midPlacing(), step: "saved" as const, updatedAt: 3 };
    for (const s of [newer, older, done]) await saveSession(s);
    expect((await findOpenSession())!.id).toBe(newer.id);
    expect((await findFinishedSession())!.id).toBe(done.id);
    await deleteSession(newer.id);
    expect((await findOpenSession())!.id).toBe(older.id);
  });

  it("opens a session stored before there was a sentence per figure", async () => {
    const { sentences: _, ...base } = midPlacing();
    const old = {
      ...base,
      updatedAt: 4,
      sentenceCardIds: ["some-sentence"],
      sentenceTargetId: "p1",
    };
    await saveSession(old as unknown as ConstellationSession);
    const back = await findOpenSession();
    expect(back!.sentences).toEqual([
      { targetId: "p1", cardId: "some-sentence" },
    ]);
    expect(back).not.toHaveProperty("sentenceCardIds");
  });
});
