import { describe, expect, it } from "vitest";
import type { InterpretationRequest, SentFigure } from "@shared/constellation";
import { buildConstellationPrompt } from "./constellationAi";

const at = (
  n: number,
  cardId: string,
  x: number,
  y: number,
  rotation = 0
): SentFigure => ({ n, cardId, x, y, rotation });

const request: InterpretationRequest = {
  spreadId: "lineage",
  sizeBefore: { width: 390, height: 620 },
  sizeAfter: { width: 390, height: 620 },
  before: [
    at(1, "self", 0.5, 0.9),
    at(2, "mother", 0.5, 0.1, 180),
    at(3, "brother", 0.1, 0.5),
    at(4, "brother", 0.9, 0.5),
  ],
  after: [
    { ...at(1, "self", 0.5, 0.9), movementCardId: "entanglement" },
    at(2, "mother", 0.1, 0.1, 180),
    at(3, "brother", 0.1, 0.5, 90),
    at(5, "father", 0.9, 0.9),
  ],
};

describe("buildConstellationPrompt", () => {
  const prompt = buildConstellationPrompt(request);

  it("describes the table in words, with the cards' names", () => {
    expect(prompt).toContain("המבט שלך והמבט של אמא נפגשים.");
    expect(prompt).not.toMatch(/mother|brother|0\.\d/);
  });

  it("tells two figures with the same card apart, and says what changed", () => {
    expect(prompt).toContain("- אמא: המקום השתנה.");
    expect(prompt).toContain("- אח (1): כיוון המבט השתנה.");
    expect(prompt).toContain("- הוסרה דמות: אח (2).");
    expect(prompt).toContain("- נוספה דמות: אבא.");
    expect(prompt).not.toMatch(/- אתה: .*השתנה/);
  });

  it("brings the movement card with its plain sentence", () => {
    expect(prompt).toContain('הקלף "הסתבכות". אדם חי חלק מהסיפור');
  });

  it("says when nothing moved", () => {
    expect(
      buildConstellationPrompt({ ...request, after: request.before })
    ).toContain("שום דמות לא זזה");
  });

  it("says who looks at no one", () => {
    const turnedAway = [
      ...request.before.slice(0, 2),
      at(3, "brother", 0.1, 0.5, 270),
      at(4, "brother", 0.9, 0.5, 90),
    ];
    expect(
      buildConstellationPrompt({ ...request, before: turnedAway })
    ).toContain("לא פונים לאף דמות: אח (1), אח (2).");
  });

  it("counts a gaze into the gap between two figures as a gaze", () => {
    const text = buildConstellationPrompt({
      ...request,
      before: [
        at(1, "self", 0.5, 0.9),
        at(2, "mother", 0.1, 0.5, 270),
        at(5, "father", 0.9, 0.5, 90),
      ],
    });
    expect(text).toContain("המבט שלך פונה לכיוון של אמא ושל אבא.");
    expect(text).not.toMatch(/לא פונים לאף דמות: [^\n]*אתה/);
  });

  it("asks for questions from the drawn cards, not a second description", () => {
    for (const rule of ["אל תחזור עליו", "נולדות מקלף שנשלף"])
      expect(prompt).toContain(rule);
  });

  it("asks for plain language, questions and no diagnosis", () => {
    for (const rule of ["הסבר אותו מיד", "אל תאבחן", "אל תנחש", "ושאל"])
      expect(prompt).toContain(rule);
  });
});
