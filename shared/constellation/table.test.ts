import { describe, expect, it } from "vitest";
import {
  SPREADS,
  TABLE_INSET,
  addFigure,
  angleBetween,
  getSpread,
  keepInside,
  moveFigure,
  nearestFigure,
  normalizeAngle,
  pointAt,
  removeFigure,
  renameFigure,
  shortestTurn,
  snapAngle,
  startTable,
  tableInset,
  tokenSize,
  toRelative,
  toTablePoint,
  turnFigure,
  waitingPoints,
  type TableState,
} from "./index";

const PHONE = { width: 390, height: 684 };
const SMALL = { width: 320, height: 472 };
const empty: TableState = { placed: [], waiting: [] };

describe("constellation table geometry", () => {
  it("snaps to the nearest of eight directions, 0..315", () => {
    const cases = [
      [0, 0],
      [22, 0],
      [23, 45],
      [100, 90],
      [340, 0],
      [-45, 315],
      [-10, 0],
      [765, 45],
    ];
    for (const [deg, want] of cases)
      expect(Object.is(snapAngle(deg), want), `${deg}`).toBe(true);
  });

  it("measures direction clockwise from the top of the table", () => {
    const c = { x: 100, y: 100 };
    expect(angleBetween(c, { x: 100, y: 20 })).toBeCloseTo(0);
    expect(angleBetween(c, { x: 180, y: 100 })).toBeCloseTo(90);
    expect(angleBetween(c, { x: 100, y: 180 })).toBeCloseTo(180);
    expect(angleBetween(c, { x: 20, y: 100 })).toBeCloseTo(270);
    for (const deg of [0, 45, 135, 270, 315])
      expect(snapAngle(angleBetween(c, pointAt(c, deg, 64)))).toBe(deg);
  });

  it("turns the short way round", () => {
    expect(shortestTurn(315, 0)).toBe(360);
    expect(shortestTurn(0, 315)).toBe(-45);
    expect(shortestTurn(720, 90)).toBe(810);
    expect(shortestTurn(-45, 315)).toBe(-45);
    expect(normalizeAngle(-45)).toBe(315);
  });

  it("round-trips positions, and the same layout fits any table size", () => {
    for (const size of [PHONE, SMALL])
      for (const pos of [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
        { x: 0.3, y: 0.7 },
      ]) {
        const px = toTablePoint(pos, size);
        expect(px.x).toBeGreaterThanOrEqual(TABLE_INSET.side);
        expect(px.x).toBeLessThanOrEqual(size.width - TABLE_INSET.side);
        expect(px.y).toBeLessThanOrEqual(size.height - TABLE_INSET.bottom);
        const back = toRelative(px, size);
        expect(back.x).toBeCloseTo(pos.x);
        expect(back.y).toBeCloseTo(pos.y);
      }
  });

  it("stops at the edges, also on a table with no room", () => {
    expect(toRelative({ x: -500, y: 9999 }, PHONE)).toEqual({ x: 0, y: 1 });
    const tiny = toRelative({ x: 10, y: 10 }, { width: 0, height: 0 });
    expect(tiny.x).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(tiny.y)).toBe(true);
    expect(keepInside({ x: -16, y: 800 }, PHONE, 22)).toEqual({
      x: 22,
      y: 662,
    });
  });

  it("lines waiting figures up inside the table without overlap", () => {
    for (const size of [SMALL, PHONE, { width: 1280, height: 700 }])
      for (let n = 0; n <= 8; n++) {
        const pts = waitingPoints(n, size);
        expect(pts).toHaveLength(n);
        pts.forEach((p, i) => {
          expect(p.x).toBeGreaterThanOrEqual(38);
          expect(p.x).toBeLessThanOrEqual(size.width - 38);
          expect(p.y).toBeLessThan(size.height);
          for (const q of pts.slice(i + 1))
            expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThanOrEqual(76);
        });
      }
    const [first, second] = waitingPoints(2, PHONE);
    expect(first.x).toBeGreaterThan(second.x); // מימין לשמאל
  });
});

describe("constellation token size", () => {
  it("grows with the shorter side of the table, between 56 and 96", () => {
    expect(tokenSize({ width: 390, height: 620 })).toBe(56);
    expect(tokenSize({ width: 980, height: 720 })).toBe(94);
    expect(tokenSize({ width: 1920, height: 950 })).toBe(96);
    expect(tableInset(PHONE)).toEqual(TABLE_INSET);
  });

  it("keeps the phone layout exactly as it was", () => {
    expect(toTablePoint({ x: 0, y: 0 }, PHONE)).toEqual({ x: 48, y: 46 });
    expect(toTablePoint({ x: 1, y: 1 }, PHONE)).toEqual({ x: 342, y: 602 });
    expect(waitingPoints(5, PHONE)).toEqual([
      { x: 327, y: 506 },
      { x: 239, y: 506 },
      { x: 151, y: 506 },
      { x: 63, y: 506 },
      { x: 195, y: 612 },
    ]);
  });
});

describe("constellation table figures", () => {
  it("starts every spread with its figures waiting and self last", () => {
    for (const spread of SPREADS) {
      const t = startTable(spread);
      expect(t.placed).toEqual([]);
      expect(t.waiting.map(f => f.cardId).sort()).toEqual(
        [...spread.requiredFigures].sort()
      );
      if (t.waiting.length) expect(t.waiting.at(-1)?.cardId).toBe("self");
    }
    expect(startTable(getSpread("lineage")!).waiting).toHaveLength(7);
  });

  it("holds the same card twice, each with its own id, name and place", () => {
    let t = addFigure(addFigure(empty, "brother", " דני "), "brother");
    const [a, b] = t.waiting;
    expect(a.id).not.toBe(b.id);
    expect([a.label, b.label]).toEqual(["דני", undefined]);
    t = moveFigure(moveFigure(t, a.id, { x: 0.2, y: 0.2 }), b.id, {
      x: 0.8,
      y: 0.8,
    });
    t = renameFigure(t, b.id, "יוסי");
    expect(t.waiting).toEqual([]);
    expect(t.placed).toMatchObject([
      { label: "דני", x: 0.2, rotation: 0 },
      { label: "יוסי", x: 0.8, rotation: 0 },
    ]);
    expect(renameFigure(t, b.id, "  ").placed[1].label).toBeUndefined();
  });

  it("keeps ids unique after a figure in the middle is removed", () => {
    let t = addFigure(addFigure(empty, "mother"), "father");
    t = addFigure(removeFigure(t, t.waiting[0].id), "sister");
    expect(new Set(t.waiting.map(f => f.id)).size).toBe(2);
  });

  it("moves without losing direction, clamps, and turns in steps", () => {
    let t = addFigure(empty, "mother");
    const { id } = t.waiting[0];
    expect(turnFigure(t, id, 90)).toBe(t); // מי שמחכה עוד לא מסתכל לשום מקום
    t = turnFigure(moveFigure(t, id, { x: 0.5, y: 0.5 }), id, 100);
    t = moveFigure(t, id, { x: 4, y: -1 });
    expect(t.placed[0]).toMatchObject({ x: 1, y: 0, rotation: 90 });
    expect(turnFigure(t, id, 92)).toBe(t); // אין שינוי, אין רינדור
  });

  it("finds the placed figure nearest to a point", () => {
    let t = addFigure(addFigure(empty, "mother"), "father");
    const [m, f] = t.waiting;
    expect(nearestFigure(t, { x: 0, y: 0 }, PHONE)).toBeUndefined();
    t = moveFigure(moveFigure(t, m.id, { x: 0, y: 0 }), f.id, { x: 1, y: 1 });
    expect(nearestFigure(t, { x: 300, y: 600 }, PHONE)?.id).toBe(f.id);
  });
});
