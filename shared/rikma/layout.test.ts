import { describe, expect, it } from "vitest";
import { angleBetween, pointAt } from "../constellation/table";
import {
  cardBox,
  figureCardPoint,
  viewCardPoint,
  viewLine,
} from "./layout";

const BOARD = { width: 900, height: 700 };
const TOKEN = 56;

const cross = (
  a: { x: number; y: number },
  b: { x: number; y: number },
  p: { x: number; y: number }
) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);

describe("rikma card layout", () => {
  it("sizes the card box from the token", () => {
    expect(cardBox(56)).toEqual({ w: 34, h: 51 });
    expect(cardBox(96)).toEqual({ w: 58, h: 87 });
  });

  it("places the figure card behind the figure's back", () => {
    const center = { x: 450, y: 350 };
    const p = figureCardPoint(center, 0, TOKEN, 0, BOARD);
    // rotation 0 = looking up, so behind is down
    expect(p.y).toBeGreaterThan(center.y);
    expect(p.x).toBeCloseTo(center.x);
    expect(p.y).toBeCloseTo(center.y + TOKEN * 1.05);
    const p90 = figureCardPoint(center, 90, TOKEN, 0, BOARD);
    // looking right, behind is left
    expect(p90.x).toBeLessThan(center.x);
    expect(p90.y).toBeCloseTo(center.y);
  });

  it("shifts the second figure card sideways", () => {
    const center = { x: 450, y: 350 };
    const first = figureCardPoint(center, 0, TOKEN, 0, BOARD);
    const second = figureCardPoint(center, 0, TOKEN, 1, BOARD);
    const { w } = cardBox(TOKEN);
    expect(second).not.toEqual(first);
    expect(Math.abs(second.x - first.x)).toBeCloseTo(w * 0.8);
    expect(second.y).toBeCloseTo(first.y);
  });

  it("places the view card near the viewer, beside the line", () => {
    const from = { x: 200, y: 350 };
    const to = { x: 700, y: 350 };
    const p = viewCardPoint(from, to, TOKEN, 0, BOARD);
    const d = Math.hypot(to.x - from.x, to.y - from.y);
    const along = Math.min(Math.max(TOKEN * 0.95, 0.34 * d), d / 2);
    expect(p.x).toBeCloseTo(from.x + along);
    expect(p.y).not.toBeCloseTo(from.y);
    const { w } = cardBox(TOKEN);
    expect(Math.abs(p.y - from.y)).toBeCloseTo(w * 0.65);
    const second = viewCardPoint(from, to, TOKEN, 1, BOARD);
    expect(second).not.toEqual(p);
    expect(Math.abs(second.y - from.y)).toBeCloseTo(w * 0.65 + w * 0.85);
    // on the line towards the viewer, never past the middle
    expect(p.x).toBeLessThanOrEqual(from.x + d / 2);
  });

  it("puts the two directions of one pair on opposite sides of the line", () => {
    const a = { x: 200, y: 300 };
    const b = { x: 650, y: 450 };
    for (const index of [0, 1]) {
      const ab = viewCardPoint(a, b, TOKEN, index, BOARD);
      const ba = viewCardPoint(b, a, TOKEN, index, BOARD);
      const sideAB = cross(a, b, ab);
      const sideBA = cross(a, b, ba);
      expect(Math.sign(sideAB)).toBe(-Math.sign(sideBA));
      expect(Math.abs(sideAB)).toBeGreaterThan(1);
      expect(Math.abs(sideBA)).toBeGreaterThan(1);
    }
  });

  it("keeps all card points inside the board", () => {
    const { h } = cardBox(TOKEN);
    const pad = h / 2;
    const size = { width: 300, height: 260 };
    const corners = [
      { x: 10, y: 10 },
      { x: 290, y: 10 },
      { x: 10, y: 250 },
      { x: 290, y: 250 },
    ];
    for (const c of corners) {
      for (const index of [0, 1]) {
        for (const rotation of [0, 45, 90, 180, 270]) {
          const p = figureCardPoint(c, rotation, 56, index, size);
          expect(p.x).toBeGreaterThanOrEqual(pad);
          expect(p.x).toBeLessThanOrEqual(size.width - pad);
          expect(p.y).toBeGreaterThanOrEqual(pad);
          expect(p.y).toBeLessThanOrEqual(size.height - pad);
        }
        const vp = viewCardPoint(corners[0], corners[3], 56, index, size);
        expect(vp.x).toBeGreaterThanOrEqual(pad);
        expect(vp.x).toBeLessThanOrEqual(size.width - pad);
        expect(vp.y).toBeGreaterThanOrEqual(pad);
        expect(vp.y).toBeLessThanOrEqual(size.height - pad);
      }
    }
  });

  it("draws the view line between the token edges", () => {
    const from = { x: 200, y: 300 };
    const to = { x: 500, y: 300 };
    const { a, b } = viewLine(from, to, TOKEN);
    const r = TOKEN / 2 + 4;
    expect(a.x).toBeCloseTo(from.x + r);
    expect(a.y).toBeCloseTo(from.y);
    expect(b.x).toBeCloseTo(to.x - r);
    expect(b.y).toBeCloseTo(to.y);
    // arbitrary direction: both ends lie on the segment, r from the centres
    const p1 = { x: 220, y: 280 };
    const p2 = { x: 610, y: 470 };
    const line = viewLine(p1, p2, TOKEN);
    expect(
      Math.hypot(line.a.x - p1.x, line.a.y - p1.y)
    ).toBeCloseTo(r);
    expect(
      Math.hypot(line.b.x - p2.x, line.b.y - p2.y)
    ).toBeCloseTo(r);
    expect(angleBetween(p1, line.a)).toBeCloseTo(angleBetween(p1, p2));
    expect(pointAt(p1, angleBetween(p1, p2), r).x).toBeCloseTo(line.a.x);
  });
});
