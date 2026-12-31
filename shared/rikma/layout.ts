/**
 * מיקומי הקלפים על השולחן (פיקסלים בתוך הלוח), לפי טוקן הדמות וגודל השולחן.
 * קלף דמות לצד הדמות; קלף מבט על הקו בין הצופה לנמבט, לצד כיוון התנועה.
 */
import {
  angleBetween,
  keepInside,
  pointAt,
  type Point,
  type Size,
} from "../constellation/table";

/** קלף ב מונח לצד קלף א בלי לכסות אותו, בצד שמתרחק מהדמות (`side`: 1 ימינה, -1 שמאלה). */
function beside(point: Point, w: number, index: number, side: number): Point {
  return { x: point.x + side * index * w * 1.08, y: point.y };
}

export function cardBox(token: number): { w: number; h: number } {
  const w = Math.round(token * 0.6);
  return { w, h: Math.round(w * 1.5) };
}

/**
 * קלף דמות מונח לצד הדמות, בצד שפונה אל שפת השולחן: המבט, השם שמתחת לדמות ואמצע השולחן נשארים פנויים.
 * קלף ב מונח מעבר לקלף א, רחוק יותר מהדמות.
 */
export function figureCardPoint(
  center: Point,
  token: number,
  index: number,
  size: Size
): Point {
  const { w, h } = cardBox(token);
  const side = center.x >= size.width / 2 ? 1 : -1;
  const x = center.x + side * (token / 2 + w / 2 + 6 + index * w * 1.08);
  return keepInside({ x, y: center.y }, size, h / 2);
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
  // קרוב למי שמסתכל, כדי שאמצע השולחן יישאר פנוי לדמויות שעומדות בין השתיים
  const along = Math.min(token * 1.3, d / 2);
  const angle = angleBetween(from, to);
  const base = pointAt(from, angle, along);
  // מימין לכיוון המבט: הכיוון ההפוך נופל בצד השני של הקו
  const p = pointAt(base, angle + 90, w * 0.7);
  // קלף ב מתרחק ממי שמסתכל, כדי לא לכסות אותו ואת שמו
  return keepInside(beside(p, w, index, p.x >= from.x ? 1 : -1), size, h / 2);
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
