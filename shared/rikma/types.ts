/**
 * "ריקמת הרוח": טיפוסים לכלי הטארוט התייחסותי. קוד טהור משותף, בלי UI ובלי אחסון.
 * הסשנים נשמרים רק במכשיר של המשתמש, ולכן RikmaSession הוא גם מבנה הגיבוי ב-JSON.
 */
import type { Placement } from "../constellation/types";
import type { Size, TableState } from "../constellation/table";

export const RIKMA_MAX_FIGURES = 4;
export const RIKMA_MIN_FIGURES = 2;
export const RIKMA_NAME_MAX = 24;
export const RIKMA_SENTENCE_MAX = 140;
export const RIKMA_CARDS_PER_KEY = 2;

export type FigureKind = "person" | "group" | "abstract";
export const RIKMA_STEPS = [
  "intention",
  "placing",
  "observing",
  "adjusting",
  "closing",
  "saved",
] as const;
export type RikmaStep = (typeof RIKMA_STEPS)[number];

/** id is the placement id on the table ("f1", "f2"...), as created by addFigure in shared/constellation/table.ts */
export interface RikmaFigure {
  id: string;
  name: string;
  kind: FigureKind;
}
export interface Spot {
  x: number;
  y: number;
  rotation: number;
}
export interface RikmaCard {
  cardId: string; // tarot card id, e.g. "major-00"
  kind: "figure" | "view";
  from: string; // figure id (for "figure": the figure itself; for "view": the one who looks)
  to?: string; // only for "view"
  seq: number; // 1 or 2 within its key
  at: number; // timestamp
  step: RikmaStep;
  spots: Record<string, Spot>; // where the involved figures stood when it was drawn
}
export interface RikmaMove {
  figureId: string;
  from: Spot;
  to: Spot;
}
export interface RikmaSentence {
  figureId: string;
  text: string;
}
export interface RikmaSession {
  id: string;
  createdAt: number;
  updatedAt: number;
  step: RikmaStep;
  opening: "question" | "explore";
  intention: string;
  figures: RikmaFigure[];
  table: TableState;
  tableSize: Size | null;
  initialLayout: Placement[];
  cards: RikmaCard[];
  moves: RikmaMove[];
  sentences: RikmaSentence[];
  notes: string;
  usedCardIds: string[]; // cards of the parent table (same deck)
  parentId?: string;
  insideOf?: { figureId: string; name: string };
  childId?: string;
}
