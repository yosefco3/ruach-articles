// @vitest-environment happy-dom
/**
 * הבדיקה של שני המאפיינים האופציונליים שהוספנו ל-TableBoard: figureView ו-overlay.
 * בלי השניים האלה השולחן נשאר בדיוק כמו היום.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { getCard } from "@shared/constellation";
import type { TableState } from "@shared/constellation/table";
import { TableBoard } from "../constellation/TableBoard";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

class FakeResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

const table: TableState = {
  placed: [
    { id: "f1", cardId: "mother", x: 0.5, y: 0.5, rotation: 0, label: "סבא" },
  ],
  waiting: [],
};

const props = {
  table,
  update: () => {},
  selectedId: null,
  onSelect: () => {},
  guide: "הנחיה",
};

let root: Root;
let container: HTMLElement;

beforeEach(() => {
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver =
    FakeResizeObserver;
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => 400,
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => 400,
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("TableBoard additive props", () => {
  it("renders as before when figureView and overlay are absent", () => {
    act(() => root.render(<TableBoard {...props} />));
    const token = container.querySelector<HTMLElement>("[data-figure='f1']");
    expect(token).toBeTruthy();
    expect(token!.getAttribute("data-kind")).toBeNull();
    expect(token!.textContent).toContain("סבא");
    expect(token!.querySelector("i")).toBeTruthy();
    expect(container.querySelector(".cst-board")!.textContent).not.toContain(
      "שכבה"
    );
  });

  it("figureView sets the name and kind and drops the image", () => {
    act(() =>
      root.render(
        <TableBoard
          {...props}
          figureView={() => ({ name: "הקבוצה", kind: "group" })}
        />
      )
    );
    const token = container.querySelector<HTMLElement>("[data-figure='f1']")!;
    expect(token.getAttribute("data-kind")).toBe("group");
    expect(token.textContent).toContain("הקבוצה");
    expect(token.getAttribute("aria-label")).toContain("הקבוצה");
    expect(token.querySelector("i")).toBeNull();
  });

  it("overlay renders inside the board with the board measures", () => {
    const seen: {
      token: number;
      center: unknown;
      draggingId: string | null;
    }[] = [];
    act(() =>
      root.render(
        <TableBoard
          {...props}
          overlay={({ token, centerOf, draggingId }) => {
            seen.push({ token, center: centerOf("f1"), draggingId });
            return <span data-testid="layer">שכבה</span>;
          }}
        />
      )
    );
    const layer = container.querySelector("[data-testid='layer']");
    expect(layer).toBeTruthy();
    expect(container.querySelector(".cst-board")!.contains(layer!)).toBe(true);
    expect(seen[0].token).toBeGreaterThan(0);
    expect(seen[0].center).toBeTruthy();
    expect(seen[0].draggingId).toBeNull();
  });

  it("the default card image still resolves for a real card", () => {
    expect(getCard("mother")?.image).toBeTruthy();
  });
});
