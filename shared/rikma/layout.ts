/**
 * מיקומי הקלפים על השולחן (פיקסלים בתוך הלוח), לפי טוקן הדמות וגודל השולחן.
 * קלף דמות מאחורי הגב שלה; קלף מבט על הקו בין הצופה לנמבט, לצד כיוון התנועה.
 */
import {
  angleBetween,
  keepInside,
  pointAt,
  type Point,
  type Size,
} from "../constellation/table";

export function cardBox(token: number): { w: number; h: number } {
  const w = Math.round(token * 0.6);
  return { w, h: Math.round(w * 1.5) };
}

export function figureCardPoint(
  center: Point,
  rotation: number,
  token: number,
  index: number,
  size: Size
): Point {
  const { w, h } = cardBox(token);
  const base = pointAt(center, rotation + 180, token * 1.05);
  // הקלף השני זז הצידה, בניצב למבט
  const p = pointAt(base, rotation + 90, w * 0.8 * index);
  return keepInside(p, size, h / 2);
}

export function viewCardPoint(
  from: Point,
  to: Point,
  token: number,
  index: number,
  size: Size
): Point {
  const { w, h } = cardBox(token);
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  const along = Math.min(Math.max(token * 0.95, 0.34 * d), d / 2);
  const angle = angleBetween(from, to);
  const base = pointAt(from, angle, along);
  // מימין לכיוון המבט: הכיוון ההפוך נופל בצד השני של הקו
  const p = pointAt(base, angle + 90, w * 0.65 + index * w * 0.85);
  return keepInside(p, size, h / 2);
}

export function viewLine(
  from: Point,
  to: Point,
  token: number
): { a: Point; b: Point } {
  const r = token / 2 + 4;
  return {
    a: pointAt(from, angleBetween(from, to), r),
    b: pointAt(to, angleBetween(to, from), r),
  };
}
