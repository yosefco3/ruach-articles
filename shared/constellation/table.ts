/**
 * השולחן: גאומטריה (גבולות, כיוון מבט, snap) ופעולות על הדמויות. קוד טהור, בלי DOM.
 * המיקום נשמר יחסית לשטח שמותר לעמוד בו (השולחן פחות TABLE_INSET), ולכן דמות, החץ והשם שלה
 * נשארים על השולחן בכל גודל מסך, גם אם הוצבה במסך אחר.
 */
import type { Placement, Spread } from "./types";

export interface Point {
  x: number;
  y: number;
}
export interface Size {
  width: number;
  height: number;
}

export const GAZE_STEP = 45;
export const TOKEN_SIZE = 56;
/** המרחק המזערי של מרכז הדמות מהקצה, בפיקסלים: מקום לחץ המבט, ולמטה גם לשם בשתי שורות. */
export const TABLE_INSET = { side: 48, top: 46, bottom: 82 } as const;

const clamp = (v: number, min: number, max: number) =>
  Math.min(Math.max(v, min), Math.max(min, max));
const clamp01 = (v: number) => clamp(v, 0, 1);

/** גודל הדמות בפיקסלים: גדל עם השולחן, מ-TOKEN_SIZE ועד 96. */
export function tokenSize({ width, height }: Size): number {
  return Math.round(clamp(Math.min(width, height) * 0.13, TOKEN_SIZE, 96));
}

/** השוליים שגדלים עם הדמות. בדמות של TOKEN_SIZE הם TABLE_INSET. */
export function tableInset(size: Size) {
  const t = tokenSize(size);
  return { side: t / 2 + 20, top: t / 2 + 18, bottom: t + 26 };
}

function standingArea(size: Size) {
  const inset = tableInset(size);
  return {
    inset,
    width: Math.max(1, size.width - 2 * inset.side),
    height: Math.max(1, size.height - inset.top - inset.bottom),
  };
}

/** מיקום יחסי (0..1) לנקודה בפיקסלים על השולחן. */
export function toTablePoint(pos: Point, size: Size): Point {
  const area = standingArea(size);
  return {
    x: area.inset.side + pos.x * area.width,
    y: area.inset.top + pos.y * area.height,
  };
}

/** נקודה בפיקסלים למיקום יחסי. נקודה מחוץ לגבולות נעצרת בקצה. */
export function toRelative(point: Point, size: Size): Point {
  const area = standingArea(size);
  return {
    x: clamp01((point.x - area.inset.side) / area.width),
    y: clamp01((point.y - area.inset.top) / area.height),
  };
}

/** זווית בתחום 0..359. */
export function normalizeAngle(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/** הכיוון הקרוב מתוך שמונה (0, 45, ... 315). */
export function snapAngle(deg: number): number {
  return normalizeAngle(Math.round(deg / GAZE_STEP) * GAZE_STEP);
}

/** הכיוון מנקודה לנקודה, בשפה של Placement.rotation: 0 = למעלה, עם כיוון השעון. */
export function angleBetween(from: Point, to: Point): number {
  return normalizeAngle(
    (Math.atan2(to.x - from.x, from.y - to.y) * 180) / Math.PI
  );
}

/** אותו כיוון כמו `to`, כזווית רציפה שקרובה ל-`from`, כדי שהחץ יסתובב בדרך הקצרה. */
export function shortestTurn(from: number, to: number): number {
  return from + (normalizeAngle(to - from + 180) - 180);
}

/** הנקודה במרחק `radius` ממרכז הדמות בכיוון נתון. */
export function pointAt(center: Point, deg: number, radius: number): Point {
  const rad = (deg * Math.PI) / 180;
  return {
    x: center.x + Math.sin(rad) * radius,
    y: center.y - Math.cos(rad) * radius,
  };
}

/** מקרב נקודה לתוך השולחן, כך שיישאר סביבה שוליים של `pad` פיקסלים. */
export function keepInside(point: Point, size: Size, pad: number): Point {
  return {
    x: clamp(point.x, pad, size.width - pad),
    y: clamp(point.y, pad, size.height - pad),
  };
}

/**
 * איפה מחכות הדמויות שעוד לא הונחו: בשורות בקצה התחתון של השולחן, מימין לשמאל.
 * השורה האחרונה (אולי חלקית) היא התחתונה.
 */
export function waitingPoints(count: number, size: Size): Point[] {
  const t = tokenSize(size);
  const perRow = Math.max(
    1,
    Math.floor(size.width / (size.width < 360 ? t + 22 : t + 32))
  );
  const gap = Math.min(t + 32, size.width / perRow);
  const rows = Math.ceil(count / perRow);
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / perRow);
    const inRow = row < rows - 1 ? perRow : count - perRow * (rows - 1);
    return {
      x: size.width / 2 + ((inRow - 1) / 2 - (i % perRow)) * gap,
      y: size.height - (t / 2 + 44) - (rows - 1 - row) * (t + 50),
    };
  });
}

/** דמות שעוד לא הונחה: אין לה מיקום ואין לה כיוון מבט. */
export type WaitingFigure = Pick<Placement, "id" | "cardId" | "label">;

export interface TableState {
  placed: Placement[];
  waiting: WaitingFigure[];
}

/** מזהה שלא תפוס על השולחן. לא תלוי באקראיות, כי crypto.randomUUID לא קיים ב-http. */
function nextId({ placed, waiting }: TableState): string {
  const used = [...placed, ...waiting].map(p => Number(p.id.slice(1)) || 0);
  return `p${Math.max(0, ...used) + 1}`;
}

const cleanLabel = (label?: string) => label?.trim() || undefined;

export function addFigure(
  table: TableState,
  cardId: string,
  label?: string
): TableState {
  const figure = { id: nextId(table), cardId, label: cleanLabel(label) };
  return { ...table, waiting: [...table.waiting, figure] };
}

/** שולחן חדש: הדמויות של הפריסה מחכות, ו"אני" אחרון, כמו בהנחיות ההצבה של הפריסות. */
export function startTable(spread: Spread): TableState {
  return [...spread.requiredFigures]
    .reverse()
    .reduce<TableState>((t, cardId) => addFigure(t, cardId), {
      placed: [],
      waiting: [],
    });
}

/** מניח דמות שמחכה, או מזיז דמות שכבר על השולחן. */
export function moveFigure(
  table: TableState,
  id: string,
  pos: Point
): TableState {
  const at = { x: clamp01(pos.x), y: clamp01(pos.y) };
  const waiting = table.waiting.find(f => f.id === id);
  if (waiting)
    return {
      placed: [...table.placed, { ...waiting, ...at, rotation: 0 }],
      waiting: table.waiting.filter(f => f.id !== id),
    };
  return {
    ...table,
    placed: table.placed.map(p => (p.id === id ? { ...p, ...at } : p)),
  };
}

export function turnFigure(
  table: TableState,
  id: string,
  deg: number
): TableState {
  const rotation = snapAngle(deg);
  if (!table.placed.some(p => p.id === id && p.rotation !== rotation))
    return table;
  return {
    ...table,
    placed: table.placed.map(p => (p.id === id ? { ...p, rotation } : p)),
  };
}

export function renameFigure(
  table: TableState,
  id: string,
  label: string
): TableState {
  const rename = <T extends WaitingFigure>(f: T): T =>
    f.id === id ? { ...f, label: cleanLabel(label) } : f;
  return {
    placed: table.placed.map(rename),
    waiting: table.waiting.map(rename),
  };
}

export function removeFigure(table: TableState, id: string): TableState {
  return {
    placed: table.placed.filter(f => f.id !== id),
    waiting: table.waiting.filter(f => f.id !== id),
  };
}

/** הדמות המונחת הקרובה ביותר לנקודה (בפיקסלים). */
export function nearestFigure(
  table: TableState,
  point: Point,
  size: Size
): Placement | undefined {
  let best: { p: Placement; d: number } | undefined;
  for (const p of table.placed) {
    const c = toTablePoint(p, size);
    const d = Math.hypot(c.x - point.x, c.y - point.y);
    if (!best || d < best.d) best = { p, d };
  }
  return best?.p;
}
