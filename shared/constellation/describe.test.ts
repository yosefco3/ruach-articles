import { describe, expect, it } from "vitest";
import {
  describeTable,
  toRelative,
  type Placement,
  type TableFact,
} from "./index";

const SIZE = { width: 600, height: 600 };
const TALL = { width: 390, height: 620 };
const WIDE = { width: 900, height: 300 };

/** דמות לפי פיקסלים על שולחן נתון. */
const fig = (
  id: string,
  px: number,
  py: number,
  rotation: number,
  size = SIZE
): Placement => ({
  id,
  cardId: "self",
  ...toRelative({ x: px, y: py }, size),
  rotation,
});

const of = <T extends TableFact["type"]>(facts: TableFact[], type: T) =>
  facts.filter(f => f.type === type) as Extract<TableFact, { type: T }>[];

describe("describeTable", () => {
  it("returns nothing for zero or one figure", () => {
    expect(describeTable([], SIZE)).toEqual([]);
    expect(describeTable([fig("a", 200, 300, 90)], SIZE)).toEqual([]);
  });

  it("two figures facing each other: one mutual, nothing else", () => {
    const facts = describeTable(
      [fig("a", 200, 300, 90), fig("b", 400, 300, 270)],
      SIZE
    );
    expect(of(facts, "mutual")).toEqual([{ type: "mutual", a: "a", b: "b" }]);
    expect(of(facts, "looksAt")).toEqual([]);
    expect(of(facts, "unseen")).toEqual([]);
    expect(of(facts, "far")).toEqual([]);
  });

  it("one looks at the other who looks away: looksAt, and the first is unseen", () => {
    const facts = describeTable(
      [fig("a", 200, 300, 90), fig("b", 400, 300, 90)],
      SIZE
    );
    expect(of(facts, "looksAt")).toEqual([
      { type: "looksAt", from: "a", to: "b" },
    ]);
    expect(of(facts, "mutual")).toEqual([]);
    expect(of(facts, "unseen")).toEqual([{ type: "unseen", id: "a" }]);
  });

  it("the nearest figure inside the 45-degree cone wins", () => {
    const facts = describeTable(
      [
        fig("a", 100, 300, 90),
        fig("far", 450, 300, 0),
        fig("near", 250, 320, 0), // about 7 degrees off the gaze
        fig("aside", 150, 200, 0), // closer, but outside the cone
      ],
      SIZE
    );
    expect(of(facts, "looksAt").filter(f => f.from === "a")).toEqual([
      { type: "looksAt", from: "a", to: "near" },
    ]);
  });

  it("an arrow into the gap between two figures looks toward both", () => {
    const facts = describeTable(
      [fig("a", 300, 400, 0), fig("b", 200, 250, 0), fig("c", 400, 250, 0)],
      SIZE
    );
    expect(of(facts, "looksToward")).toEqual([
      { type: "looksToward", from: "a", to: ["b", "c"] },
    ]);
    expect(of(facts, "looksAt")).toEqual([]);
    expect(of(facts, "unseen").map(f => f.id)).toEqual(["a"]);
  });

  it("a figure a little to the side of the arrow still counts as looked at", () => {
    const facts = describeTable(
      [fig("a", 300, 400, 0), fig("b", 200, 250, 0)],
      SIZE
    );
    expect(of(facts, "looksAt")).toEqual([
      { type: "looksAt", from: "a", to: "b" },
    ]);
    // מעבר לצעד שלם מהחץ כבר לא מסתכלים
    const away = describeTable(
      [fig("a", 300, 400, 0), fig("b", 100, 350, 0)],
      SIZE
    );
    expect(of(away, "looksAt")).toEqual([]);
    expect(of(away, "looksToward")).toEqual([]);
  });

  it("between: a third figure stands on the line of two who face each other", () => {
    const pair = [fig("a", 100, 300, 90), fig("b", 500, 300, 270)];
    const on = describeTable([...pair, fig("c", 300, 310, 0)], SIZE);
    expect(of(on, "between")).toEqual([
      { type: "between", id: "c", a: "a", b: "b" },
    ]);
    const aside = describeTable([...pair, fig("c", 300, 420, 0)], SIZE);
    expect(of(aside, "between")).toEqual([]);
  });

  it("between: the width of the line grows with the figures on a large table", () => {
    const large = { width: 980, height: 720 }; // דמות של 94
    const at = (id: string, x: number, y: number, deg: number) =>
      fig(id, x, y, deg, large);
    const facts = describeTable(
      [at("a", 200, 300, 90), at("b", 700, 300, 270), at("c", 450, 340, 0)],
      large
    );
    expect(of(facts, "between")).toEqual([
      { type: "between", id: "c", a: "a", b: "b" },
    ]);
  });

  it("behind lists those at the figure's back, nearest first", () => {
    const facts = describeTable(
      [
        fig("a", 300, 200, 0),
        fig("far", 300, 500, 0),
        fig("near", 300, 320, 0),
      ],
      SIZE
    );
    expect(of(facts, "behind").find(f => f.id === "a")).toEqual({
      type: "behind",
      id: "a",
      behind: ["near", "far"],
    });
  });

  it("far: one clearly distant figure among three or more", () => {
    const facts = describeTable(
      [fig("a", 100, 300, 0), fig("b", 200, 300, 0), fig("c", 500, 300, 0)],
      SIZE
    );
    expect(of(facts, "far")).toEqual([{ type: "far", id: "c" }]);
  });

  it("far: none for two figures and none for an even triangle", () => {
    const two = describeTable(
      [fig("a", 100, 300, 0), fig("b", 500, 300, 0)],
      SIZE
    );
    expect(of(two, "far")).toEqual([]);
    const triangle = describeTable(
      [fig("a", 300, 150, 0), fig("b", 170, 375, 0), fig("c", 430, 375, 0)],
      SIZE
    );
    expect(of(triangle, "far")).toEqual([]);
  });

  it("two figures on the same point: no direction facts and no throw", () => {
    const placed = [fig("a", 300, 300, 90), fig("b", 300, 300, 270)];
    let facts: TableFact[] = [];
    expect(() => {
      facts = describeTable(placed, SIZE);
    }).not.toThrow();
    expect(of(facts, "looksAt")).toEqual([]);
    expect(of(facts, "mutual")).toEqual([]);
    expect(of(facts, "behind")).toEqual([]);
  });

  it("uses pixels: the same relative x/y gives a different fact on a tall and a wide table", () => {
    const placed = [fig("a", 100, 300, 180, TALL), fig("b", 250, 500, 90, TALL)];
    const tall = describeTable(placed, TALL);
    const wide = describeTable(placed, WIDE);
    expect(of(tall, "looksAt")).toEqual([
      { type: "looksAt", from: "a", to: "b" },
    ]);
    expect(of(wide, "looksAt")).toEqual([]);
  });
});
