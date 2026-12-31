import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { newRikmaSession } from "@shared/rikma/session";
import {
  deleteAllSessions,
  findCurrentSession,
  getSession,
  saveSession,
} from "./store";

describe("rikma session store", () => {
  beforeEach(async () => {
    await deleteAllSessions();
  });

  it("has nothing to resume on a new device", async () => {
    expect(await findCurrentSession()).toBeUndefined();
  });

  it("saves a session and brings it back unchanged", async () => {
    const session = newRikmaSession("s1", 1000);
    await saveSession(session);
    expect(await getSession("s1")).toEqual(session);
    expect(await findCurrentSession()).toEqual(session);
  });

  it("offers the session with the highest updatedAt", async () => {
    const older = { ...newRikmaSession("older", 1000), updatedAt: 1 };
    const newer = { ...newRikmaSession("newer", 2000), updatedAt: 2 };
    for (const s of [newer, older]) await saveSession(s);
    expect((await findCurrentSession())!.id).toBe("newer");
    await saveSession({ ...older, updatedAt: 3 });
    expect((await findCurrentSession())!.id).toBe("older");
  });

  it("returns undefined for an unknown id", async () => {
    expect(await getSession("nope")).toBeUndefined();
  });

  it("deletes all sessions at once", async () => {
    await saveSession(newRikmaSession("a", 1));
    await saveSession(newRikmaSession("b", 2));
    await deleteAllSessions();
    expect(await findCurrentSession()).toBeUndefined();
    expect(await getSession("a")).toBeUndefined();
    expect(await getSession("b")).toBeUndefined();
  });
});
