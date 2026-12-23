import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import {
  getSpread,
  moveFigure,
  newSession,
  turnFigure,
  type ConstellationSession,
} from "@shared/constellation";
import { SessionGuide } from "./SessionGuide";
import {
  currentItem,
  guideProgress,
  guideScreen,
  showsSpreadLine,
  whyStep,
} from "./guide";
import { PLACING_LINE, WHY } from "./sessionText";
import { GUIDES } from "./guideText";

const spread = getSpread("parents")!;
const fresh = () => newSession(spread);

describe("constellation session guide", () => {
  it("picks the guide by step and page", () => {
    const at = (step: ConstellationSession["step"], page = 0) =>
      guideScreen({ step, page });
    expect(at("intention")).toBe("intention");
    expect(at("placing")).toBe("placing");
    expect([at("observing"), at("observing", 2)]).toEqual([
      "observing-table",
      "observing-card",
    ]);
    expect(at("adjusting")).toBe("adjusting");
    expect([0, 1, 2].map(p => at("closing", p))).toEqual([
      "closing-sentence",
      "closing-resource",
      "closing-feeling",
    ]);
    expect(at("saved")).toBe("saved");
  });

  it("tracks the intention screen", () => {
    expect(guideProgress(fresh())).toEqual([true, false, false]);
    expect(guideProgress({ ...fresh(), intention: "  " })[1]).toBe(false);
    expect(
      guideProgress({
        ...fresh(),
        intention: "משהו",
        feeling: { before: 4, after: null },
      })
    ).toEqual([true, true, true]);
  });

  it("tracks placing and turning", () => {
    const session: ConstellationSession = { ...fresh(), step: "placing" };
    expect(guideProgress(session)).toEqual([false, false, false]);
    let table = session.table;
    for (const { id } of session.table.waiting)
      table = moveFigure(table, id, { x: 0.5, y: 0.5 });
    expect(guideProgress({ ...session, table })).toEqual([true, false, false]);
    table = turnFigure(table, table.placed[0].id, 90);
    expect(guideProgress({ ...session, table })).toEqual([true, true, false]);
  });

  it("has no progress elsewhere", () => {
    expect(guideProgress({ ...fresh(), step: "adjusting" })).toEqual([]);
  });

  it("points at the first open item, or the last when all are done", () => {
    expect(currentItem([], 3)).toBe(0);
    expect(currentItem([true, false, false], 3)).toBe(1);
    expect(currentItem([true, true, true], 3)).toBe(2);
  });

  it("shows the spread line and the why only on the screen they explain", () => {
    const html = (step: ConstellationSession["step"], page = 0) =>
      renderToString(
        <SessionGuide session={{ ...fresh(), step, page }} spread={spread} />
      );
    expect(showsSpreadLine("observing-table")).toBe(true);
    expect(showsSpreadLine("observing-card")).toBe(false);
    expect(whyStep("observing-table")).toBeUndefined();
    expect(whyStep("closing-feeling")).toBeUndefined();
    const count = (text: string, part: string) => text.split(part).length - 1;
    expect(count(html("observing"), spread.guidance.observing)).toBe(1);
    expect(html("observing")).not.toContain(WHY.observing);
    expect(html("observing", 1)).not.toContain(spread.guidance.observing);
    expect(html("observing", 1)).toContain(WHY.observing);
    expect(html("closing", 0)).toContain(WHY.closing);
    for (const page of [1, 2]) {
      expect(html("closing", page)).not.toContain(spread.guidance.closing);
      expect(html("closing", page)).not.toContain(WHY.closing);
    }
    expect(html("placing")).toContain(PLACING_LINE);
    expect(html("adjusting")).not.toContain(PLACING_LINE);
  });

  it("renders the intention guide", () => {
    const html = renderToString(
      <SessionGuide session={fresh()} spread={spread} />
    );
    expect(html).toContain("שלב 1 מתוך 6");
    expect(html).toContain(GUIDES.intention.todo[0].text);
    expect(html).toContain(`למשל: ${spread.intentionExample}`);
  });
});
