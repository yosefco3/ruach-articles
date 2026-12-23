/**
 * תיאור השולחן: מה אפשר לראות בו, כעובדות ובלי פירוש. קוד טהור, בלי ניסוח בעברית.
 * x/y יחסיים לרוחב ולגובה שונים, ולכן הכול מחושב על נקודות בפיקסלים, לפי גודל השולחן שבו הציבו.
 */
import {
  angleBetween,
  normalizeAngle,
  toTablePoint,
  tokenSize,
  type Point,
  type Size,
} from "./table";
import type { Placement } from "./types";

/** המבט קופץ ב-45 מעלות, ולכן כל כיוון מכסה חצי צעד לכל צד. */
const GAZE_HALF = 22.5;
/** כשאין דמות בכיוון החץ עצמו, מי שעומדת עד צעד שלם ממנו עדיין נחשבת בכיוון המבט. */
const GAZE_WIDE = 45;
/** פחות מזה, שתי דמויות עומדות באותו מקום ואין ביניהן כיוון. */
const SAME_SPOT = 1;
/** דמות רחוקה: השכן הקרוב שלה רחוק פי כמה מהשכן הקרוב הטיפוסי. */
const FAR_RATIO = 1.5;

export type TableFact =
  | { type: "mutual"; a: string; b: string } // מסתכלים זה על זה
  | { type: "looksAt"; from: string; to: string }
  | { type: "looksToward"; from: string; to: [string, string] } // החץ פונה אל הרווח שבין שתיים
  | { type: "between"; id: string; a: string; b: string } // על הקו בין שניים שפונים זה לזה
  | { type: "behind"; id: string; behind: string[] } // מי עומד בגבה של הדמות
  | { type: "far"; id: string } // רחוקה מכל האחרים
  | { type: "unseen"; id: string }; // איש לא מסתכל עליה

const turnBetween = (a: number, b: number) =>
  Math.abs(normalizeAngle(a - b + 180) - 180);

export function describeTable(
  placed: readonly Placement[],
  size: Size
): TableFact[] {
  if (placed.length < 2) return [];
  const figures = placed.map(p => ({
    id: p.id,
    rotation: p.rotation,
    at: toTablePoint(p, size),
  }));
  type Figure = (typeof figures)[number];
  const distance = (a: Figure, b: Figure) =>
    Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y);
  const others = (f: Figure) => figures.filter(o => o !== f);
  /** האם `o` נמצאת בכיוון `deg` מהדמות `f`. */
  const inDirection = (f: Figure, o: Figure, deg: number, half: number) =>
    distance(f, o) >= SAME_SPOT &&
    turnBetween(angleBetween(f.at, o.at), deg) <= half;
  const faces = (f: Figure, o: Figure) =>
    inDirection(f, o, f.rotation, GAZE_HALF);

  /** כמה מעלות `o` סוטה מכיוון החץ של `f`: שלילי לצד אחד, חיובי לצד השני. */
  const offGaze = (f: Figure, o: Figure) =>
    normalizeAngle(angleBetween(f.at, o.at) - f.rotation + 180) - 180;
  const nearestOf = (f: Figure, list: Figure[]) =>
    [...list].sort((a, b) => distance(f, a) - distance(f, b))[0];

  // כל דמות מסתכלת על הקרובה ביותר מבין אלה שנמצאות בכיוון החץ. כשאין שם איש,
  // מי שעומדת קצת מהצד נחשבת, ומי שהחץ שלה פונה אל הרווח שבין שתיים מסתכלת לכיוון שתיהן.
  const seenBy = new Map<string, string>();
  const towardBy = new Map<string, [string, string]>();
  for (const f of figures) {
    const direct = nearestOf(
      f,
      others(f).filter(o => faces(f, o))
    );
    if (direct) {
      seenBy.set(f.id, direct.id);
      continue;
    }
    const near = others(f).filter(o =>
      inDirection(f, o, f.rotation, GAZE_WIDE)
    );
    const left = nearestOf(
      f,
      near.filter(o => offGaze(f, o) < 0)
    );
    const right = nearestOf(
      f,
      near.filter(o => offGaze(f, o) > 0)
    );
    if (left && right) towardBy.set(f.id, [left.id, right.id]);
    else if (left || right) seenBy.set(f.id, (left ?? right).id);
  }

  const halfToken = tokenSize(size) / 2;
  const facts: TableFact[] = [];
  for (const [from, to] of Array.from(seenBy)) {
    if (seenBy.get(to) !== from) facts.push({ type: "looksAt", from, to });
    else if (
      figures.findIndex(f => f.id === from) <
      figures.findIndex(f => f.id === to)
    )
      facts.push({ type: "mutual", a: from, b: to });
  }
  for (const [from, to] of Array.from(towardBy))
    facts.push({ type: "looksToward", from, to });

  figures.forEach((a, i) => {
    for (const b of figures.slice(i + 1)) {
      if (!faces(a, b) || !faces(b, a)) continue;
      for (const c of figures)
        if (c !== a && c !== b && standsBetween(c.at, a.at, b.at, halfToken))
          facts.push({ type: "between", id: c.id, a: a.id, b: b.id });
    }
  });

  for (const f of figures) {
    const behind = others(f)
      .filter(o => inDirection(f, o, f.rotation + 180, GAZE_HALF))
      .sort((a, b) => distance(f, a) - distance(f, b))
      .map(o => o.id);
    if (behind.length) facts.push({ type: "behind", id: f.id, behind });
  }

  const far = farthest(
    figures.map(f => ({
      id: f.id,
      nearest: Math.min(...others(f).map(o => distance(f, o))),
    }))
  );
  if (far) facts.push({ type: "far", id: far });

  const seen = new Set([
    ...Array.from(seenBy.values()),
    ...Array.from(towardBy.values()).flat(),
  ]);
  for (const f of figures)
    if (!seen.has(f.id)) facts.push({ type: "unseen", id: f.id });
  return facts;
}

/** `c` על הקטע שבין `a` ל-`b`, בערך ברוחב של דמות, ולא צמודה לאחד הקצוות. */
function standsBetween(
  c: Point,
  a: Point,
  b: Point,
  halfToken: number
): boolean {
  const ab = { x: b.x - a.x, y: b.y - a.y };
  const length = Math.hypot(ab.x, ab.y);
  if (length < SAME_SPOT) return false;
  const ac = { x: c.x - a.x, y: c.y - a.y };
  const along = (ac.x * ab.x + ac.y * ab.y) / length ** 2;
  const aside = Math.abs(ac.x * ab.y - ac.y * ab.x) / length;
  return along > 0.1 && along < 0.9 && aside <= halfToken;
}

/** דמות אחת שרחוקה מכולם, יחסית לאחרות. אצל שתי דמויות המרחק הוא הדדי, ולכן אין כזאת. */
function farthest(list: { id: string; nearest: number }[]): string | undefined {
  if (list.length < 3) return undefined;
  const sorted = [...list].sort((a, b) => b.nearest - a.nearest);
  const typical = sorted[Math.floor(sorted.length / 2)].nearest;
  const [first, second] = sorted;
  const clear = first.nearest > second.nearest + SAME_SPOT;
  return clear && first.nearest >= typical * FAR_RATIO ? first.id : undefined;
}
