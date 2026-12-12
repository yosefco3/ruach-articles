import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { Router } from "wouter";
import {
  ALL_CARDS,
  FIGURES,
  SPREADS,
  getCard,
  getSpread,
} from "@shared/constellation";
import ConstellationDeck from "../ConstellationDeck";
import ConstellationIntro from "../ConstellationIntro";
import ConstellationSession from "../ConstellationSession";
import ConstellationTable from "../ConstellationTable";
import { CardText } from "./CardSheet";
import { INTRO_FIGURES, INTRO_STEPS, SIGNS } from "./content";
import {
  cardFromSearch,
  figureName,
  figuresToAdd,
  focusBackground,
  gazeWords,
  searchDeck,
  spreadFromSearch,
} from "./model";

const render = (node: React.ReactNode, ssrPath: string) =>
  renderToString(<Router ssrPath={ssrPath}>{node}</Router>);

describe("constellation deck model", () => {
  it("shows the whole deck, in four groups, with no query", () => {
    const groups = searchDeck("  ");
    expect(groups.map(g => [g.id, g.cards.length])).toEqual([
      ["figure", 20],
      ["movement", 25],
      ["resource", 15],
      ["sentence", 20],
    ]);
  });

  it("searches titles and plain text, and drops empty groups", () => {
    const groups = searchDeck("תודה");
    expect(groups.map(g => g.id)).toEqual(["resource", "sentence"]);
    expect(searchDeck("זזזז")).toEqual([]);
  });

  it("reads the open card from the URL", () => {
    expect(cardFromSearch("card=mother")?.title).toBe("אמא");
    expect(cardFromSearch("?card=nope")).toBeUndefined();
    expect(cardFromSearch("")).toBeUndefined();
  });

  it("crops every figure to its focus square", () => {
    // ריבוע ברוחב חצי תמונה, במרכז: התמונה גדולה פי שניים והמיקום באמצע
    expect(focusBackground({ x: 0.5, y: 0.75, size: 0.5 })).toEqual({
      backgroundSize: "200% auto",
      backgroundPosition: "50% 50%",
    });
    for (const { id, focus } of FIGURES) {
      const [x, y] = focusBackground(focus!)
        .backgroundPosition.split(" ")
        .map(parseFloat);
      for (const v of [x, y]) {
        expect(v, id).toBeGreaterThanOrEqual(0);
        expect(v, id).toBeLessThanOrEqual(100);
      }
    }
  });
});

describe("constellation intro", () => {
  it("only places figures that stay on the demo table", () => {
    const scenes = [...INTRO_STEPS, ...SIGNS].map(s => s.scene);
    for (const { placements, alt } of scenes) {
      expect(alt.length).toBeGreaterThan(20);
      for (const p of placements) {
        expect(INTRO_FIGURES as readonly string[]).toContain(p.cardId);
        expect(getCard(p.cardId)?.focus).toBeDefined();
        for (const v of [p.x, p.y]) {
          expect(v).toBeGreaterThan(0.1);
          expect(v).toBeLessThan(0.9);
        }
      }
    }
  });

  it("server-renders the first screen with a way to skip", () => {
    const html = render(<ConstellationIntro />, "/constellation");
    expect(html).toContain(INTRO_STEPS[0].title);
    expect(html).toContain('href="/constellation/session"');
    expect(html).toContain(INTRO_STEPS[0].scene.alt);
  });
});

describe("constellation table page", () => {
  it("server-renders the bar and the guidance, and leaves the figures to the browser", () => {
    const mother = getSpread("mother")!;
    for (const path of [
      "/constellation/table",
      "/constellation/table?spread=lineage", // הפריסה מהכתובת נקראת רק אחרי ה-hydration
    ]) {
      const html = render(<ConstellationTable />, path);
      expect(html).toContain(mother.guidance.placing);
      expect(html).toContain('href="/constellation"');
      expect(html).not.toContain("data-figure=");
      expect(html).not.toContain("<dialog");
    }
  });

  it("reads the spread from the URL, with mother as the default", () => {
    expect(spreadFromSearch("?spread=lineage").id).toBe("lineage");
    expect(spreadFromSearch("spread=nope").id).toBe("mother");
    expect(spreadFromSearch("").id).toBe("mother");
  });

  it("offers every figure once, the spread's suggestions first", () => {
    for (const spread of SPREADS) {
      const ids = figuresToAdd(spread).map(c => c.id);
      expect(new Set(ids).size).toBe(FIGURES.length);
      expect(ids.slice(0, spread.optionalFigures.length).sort()).toEqual(
        [...spread.optionalFigures].sort()
      );
    }
  });

  it("names a figure by its personal name, or by its card", () => {
    expect(figureName({ cardId: "brother", label: "דני" })).toBe("דני");
    expect(figureName({ cardId: "brother" })).toBe("אח");
    expect([0, 90, 225, 315].map(gazeWords)).toEqual([
      "למעלה",
      "ימינה",
      "למטה ושמאלה",
      "למעלה ושמאלה",
    ]);
  });
});

describe("constellation session page", () => {
  it("leaves the session itself to the browser", () => {
    const html = render(
      <ConstellationSession />,
      "/constellation/session?spread=lineage"
    );
    expect(html).toContain("<h1");
    expect(html).not.toContain("<textarea");
  });
});

describe("constellation deck page", () => {
  it("server-renders every card", () => {
    const html = render(<ConstellationDeck />, "/constellation/cards");
    for (const c of ALL_CARDS) expect(html, c.id).toContain(c.title);
    expect(html).not.toContain("<dialog");
  });

  it("leaves an open card out of the server HTML, so hydration matches", () => {
    const html = render(
      <ConstellationDeck />,
      "/constellation/cards?card=courage"
    );
    expect(html).not.toContain("<dialog");
  });

  it("shows the beginner line, the systemic text and the questions", () => {
    const card = getCard("courage")!;
    const html = renderToString(<CardText card={card} />);
    for (const t of [card.plain, card.systemic, ...card.reflection])
      expect(html).toContain(t);
  });

  it("is linked from nowhere else on the site yet", () => {
    for (const file of [
      "../../components/SiteLayout.tsx",
      "../Home.tsx",
      "../../../../server/sitemap.ts",
    ])
      expect(
        readFileSync(path.resolve(import.meta.dirname, file), "utf8"),
        file
      ).not.toContain("/constellation");
  });
});
