import { beforeEach, describe, expect, it, vi } from "vitest";
import { __resetJobs } from "../_core/jobs";
import { adminCtx, makeCaller, publicCtx, userCtx } from "../test-helpers/trpc";

const figure = { n: 1, cardId: "self", x: 0.5, y: 0.5, rotation: 0 };
const request = {
  spreadId: "lineage",
  sizeBefore: { width: 390, height: 620 },
  sizeAfter: { width: 390, height: 620 },
  before: [figure],
  after: [{ ...figure, movementCardId: "entanglement" }],
};
const counting = (used: number) => ({
  getConstellationMonthlyUsage: async () => used,
  incrementConstellationMonthlyUsage: async () => used + 1,
});

describe("constellation.interpret", () => {
  beforeEach(() => __resetJobs());

  const finish = async (
    caller: ReturnType<typeof makeCaller>["caller"],
    jobId: string
  ) =>
    vi.waitFor(async () => {
      const job = await caller.constellation.interpretResult({ jobId });
      expect(job.status).not.toBe("pending");
      return job;
    });

  it("rejects every procedure while the tool is hidden, without calling the AI", async () => {
    const { caller, generateConstellationInterpretation } = makeCaller(
      adminCtx(),
      counting(0),
      { constellationVisible: false }
    );
    await expect(caller.constellation.interpret(request)).rejects.toThrow(
      "NOT_FOUND"
    );
    await expect(caller.constellation.myUsage()).rejects.toThrow("NOT_FOUND");
    await expect(
      caller.constellation.interpretResult({
        jobId: "00000000-0000-4000-8000-000000000000",
      })
    ).rejects.toThrow("NOT_FOUND");
    expect(generateConstellationInterpretation).not.toHaveBeenCalled();
  });

  it("needs a signed-in user", async () => {
    const { caller } = makeCaller(publicCtx());
    await expect(caller.constellation.interpret(request)).rejects.toThrow();
  });

  it("returns the interpretation and counts it once", async () => {
    const { caller, db, generateConstellationInterpretation } = makeCaller(
      userCtx(),
      counting(1)
    );
    const { jobId } = await caller.constellation.interpret(request);
    expect(await finish(caller, jobId)).toEqual({
      status: "done",
      result: { interpretation: "פירוש שולחן לדוגמה", remaining: 3 },
    });
    expect(generateConstellationInterpretation).toHaveBeenCalledWith(request);
    expect(db.incrementConstellationMonthlyUsage).toHaveBeenCalledOnce();
  });

  it.each([
    ["a name", { ...request, after: [{ ...figure, label: "יוסי" }] }],
    ["a note", { ...request, after: [{ ...figure, note: "סוד" }] }],
    ["an intention", { ...request, intention: "סוד" }],
    [
      "free text as a card",
      { ...request, before: [{ ...figure, cardId: "סוד" }] },
    ],
    ["a card from another group", { ...request, sentenceCardId: "self" }],
  ])("refuses a request with %s", async (_what, bad) => {
    const { caller, generateConstellationInterpretation } = makeCaller(
      userCtx(),
      counting(0)
    );
    await expect(
      caller.constellation.interpret(bad as typeof request)
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(generateConstellationInterpretation).not.toHaveBeenCalled();
  });

  it("stops at the monthly limit", async () => {
    const { caller, generateConstellationInterpretation } = makeCaller(
      userCtx(),
      counting(5)
    );
    await expect(caller.constellation.interpret(request)).rejects.toThrow(
      "QUOTA_EXCEEDED"
    );
    expect(generateConstellationInterpretation).not.toHaveBeenCalled();
    expect(await caller.constellation.myUsage()).toEqual({
      limit: 5,
      remaining: 0,
    });
  });

  it("runs one interpretation at a time, then frees the user", async () => {
    let release = (_: string) => {};
    const { caller, generateConstellationInterpretation } = makeCaller(
      userCtx(),
      counting(4),
      {
        generateConstellationInterpretation: () =>
          new Promise<string>(r => (release = r)),
      }
    );
    const results = await Promise.allSettled(
      [1, 2, 3].map(() => caller.constellation.interpret(request))
    );
    const started = results.filter(r => r.status === "fulfilled");
    expect(started).toHaveLength(1);
    expect(generateConstellationInterpretation).toHaveBeenCalledOnce();
    release("פירוש");
    await finish(caller, started[0].value.jobId);
    const again = await caller.constellation.interpret(request);
    release("פירוש");
    await finish(caller, again.jobId);
  });

  it("does not count a failure, or an admin", async () => {
    const failing = makeCaller(userCtx(), counting(0), {
      generateConstellationInterpretation: async () => {
        throw new Error("provider down");
      },
    });
    const bad = await failing.caller.constellation.interpret(request);
    expect((await finish(failing.caller, bad.jobId)).status).toBe("error");
    expect(
      failing.db.incrementConstellationMonthlyUsage
    ).not.toHaveBeenCalled();

    const admin = makeCaller(adminCtx(), counting(99));
    const good = await admin.caller.constellation.interpret(request);
    expect((await finish(admin.caller, good.jobId)).status).toBe("done");
    expect(admin.db.incrementConstellationMonthlyUsage).not.toHaveBeenCalled();
  });
});
