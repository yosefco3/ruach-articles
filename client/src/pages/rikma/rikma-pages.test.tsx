// @vitest-environment happy-dom
/**
 * בדיקות של שלבי העמוד ב"ריקמת הרוח": הכוונה (עד ארבע דמויות, החמישית נדחית),
 * הסגירה (הצעת משפט ממלאת את התיבה, וטקסט חופשי נשמר), וכל נוסח ב-T אינו ריק.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { addRikmaFigure, newRikmaSession } from "@shared/rikma/session";
import { RIKMA_SENTENCE_MAX, type RikmaSession } from "@shared/rikma/types";
import { ClosingStep } from "./ClosingStep";
import { IntentionStep } from "./IntentionStep";
import { T } from "./text";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let container: HTMLElement;
let latest: RikmaSession;

function Harness({
  initial,
  step,
}: {
  initial: RikmaSession;
  step: "intention" | "closing";
}) {
  const [session, setSession] = useState(initial);
  latest = session;
  const change = (fn: (s: RikmaSession) => RikmaSession) => setSession(fn);
  return step === "intention" ? (
    <IntentionStep session={session} change={change} />
  ) : (
    <ClosingStep session={session} change={change} />
  );
}

function mount(initial: RikmaSession, step: "intention" | "closing") {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<Harness initial={initial} step={step} />));
}

const $ = (sel: string) => container.querySelector(sel);
const $$ = (sel: string) => Array.from(container.querySelectorAll(sel));
const click = (el: Element) =>
  act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));

/** הקלדה בתיבה עם native setter, כדי ש-React יקרא את השינוי. */
function type(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  act(() => {
    setter?.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function submit(form: HTMLFormElement) {
  act(() => {
    form.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true })
    );
  });
}

beforeEach(() => {
  latest = newRikmaSession("s1", 1);
});

afterEach(() => {
  if (root) act(() => root.unmount());
  container?.remove();
});

function collectLeaves(value: unknown, path: string[]): [string, unknown][] {
  if (Array.isArray(value)) {
    return value.flatMap((v, i) => collectLeaves(v, [...path, String(i)]));
  }
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([k, v]) =>
      collectLeaves(v, [...path, k])
    );
  }
  return [[path.join("."), value]];
}

describe("rikma texts", () => {
  it("every T leaf is a non-empty string", () => {
    const leaves = collectLeaves(T, []);
    expect(leaves.length).toBeGreaterThan(50);
    for (const [path, leaf] of leaves) {
      if (typeof leaf === "function") {
        const out = (leaf as (...args: unknown[]) => unknown)("א", "ב");
        expect(typeof out, path).toBe("string");
        expect((out as string).trim().length, path).toBeGreaterThan(0);
      } else {
        expect(typeof leaf, path).toBe("string");
        expect((leaf as string).trim().length, path).toBeGreaterThan(0);
      }
    }
  });
});

describe("intention step", () => {
  it("adds figures up to 4 and refuses the 5th", () => {
    mount(newRikmaSession("s1", 1), "intention");
    const names = ["אמא", "אבא", "אחות", "סבא"];
    for (const [i, name] of Array.from(names.entries())) {
      const input = $('[data-testid="rkm-figure-name"]') as HTMLInputElement;
      type(input, name);
      const form = $(".rkm-add") as HTMLFormElement;
      submit(form);
      expect(latest.figures.length).toBe(i + 1);
    }
    // החמישית נדחית: הכפתור מושבת, הטקסט מופיע, ואין דמות נוספת
    type($('[data-testid="rkm-figure-name"]') as HTMLInputElement, "חמישי");
    submit($(".rkm-add") as HTMLFormElement);
    expect(
      ($('[data-testid="rkm-figure-add"]') as HTMLButtonElement).disabled
    ).toBe(true);
    expect(container.textContent).toContain(T.intention.full);
    expect($$(".rkm-figure-list li").length).toBe(4);
    expect(latest.figures.map(f => f.name)).toEqual(names);
  });

  it("keeps the chosen kind for a new figure", () => {
    mount(newRikmaSession("s1", 1), "intention");
    click($('[data-testid="rkm-kind-group"]')!);
    type($('[data-testid="rkm-figure-name"]') as HTMLInputElement, "המשפחה");
    submit($(".rkm-add") as HTMLFormElement);
    expect(latest.figures[0].kind).toBe("group");
  });
});

describe("closing step", () => {
  function withFigures(): RikmaSession {
    let s = newRikmaSession("s1", 1);
    s = addRikmaFigure(s, "אמא", "person", 2);
    s = addRikmaFigure(s, "אבא", "person", 3);
    return s;
  }

  it("shows each figure, its textarea and a collapsed suggestions toggle", () => {
    const session = withFigures();
    mount(session, "closing");
    const areas = $$('[data-testid="rkm-sentence"]') as HTMLTextAreaElement[];
    expect(areas.map(a => a.dataset.figure)).toEqual(
      session.figures.map(f => f.id)
    );
    for (const a of areas) {
      expect(a.maxLength).toBe(RIKMA_SENTENCE_MAX);
      expect(a.value).toBe("");
    }
    const toggles = $$('[data-testid="rkm-suggest"]');
    expect(toggles.length).toBe(2);
    for (const t of toggles) {
      expect((t.closest("details") as HTMLDetailsElement).open).toBe(false);
      expect(t.textContent).toContain(T.closing.suggestTitle);
    }
    expect(container.textContent).toContain(T.closing.dontTitle);
    expect(container.textContent).toContain(T.closing.optional);
  });

  it("a suggestion chip fills the textarea, and free text is kept", () => {
    const session = withFigures();
    mount(session, "closing");
    const first = session.figures[0];
    const other = session.figures[1];
    const suggestion = T.closing.suggestions[0];

    const chip = $(
      `[data-testid="rkm-suggestion"][data-figure="${first.id}"]`
    ) as HTMLButtonElement | null;
    expect(chip).toBeTruthy();
    click(chip!);
    expect(latest.sentences.find(x => x.figureId === first.id)?.text).toBe(
      chip!.textContent
    );
    const area = $(
      `[data-testid="rkm-sentence"][data-figure="${first.id}"]`
    ) as HTMLTextAreaElement;
    expect(area.value).toBe(chip!.textContent);

    type(area, "משפט חופשי משלי");
    expect(latest.sentences.find(x => x.figureId === first.id)?.text).toBe(
      "משפט חופשי משלי"
    );
    expect(area.value).toBe("משפט חופשי משלי");

    // כל דמות מחזיקה משפט משלה
    expect(
      latest.sentences.find(x => x.figureId === other.id)?.text
    ).toBeUndefined();
  });

  it("notes are kept", () => {
    mount(withFigures(), "closing");
    const notes = $('[data-testid="rkm-notes"]') as HTMLTextAreaElement;
    type(notes, "מה שעלה תוך כדי");
    expect(latest.notes).toBe("מה שעלה תוך כדי");
  });
});
