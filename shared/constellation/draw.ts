/**
 * שליפה אקראית של קלפים: Fisher–Yates עם crypto.getRandomValues (secureRng של הטארוט).
 * RNG מוזרק לבדיקות.
 */
import { secureRng, type Rng } from "../tarot/draw";

export function shuffled<T>(items: readonly T[], rng: Rng = secureRng): T[] {
  const deck = [...items];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/**
 * קלף אחד לכל דמות, בלי חזרות. אם יש יותר דמויות מקלפים (פריסה חופשית גדולה),
 * החפיסה נטרפת מחדש וממשיכים ממנה.
 */
export function deal<T>(
  items: readonly T[],
  count: number,
  rng: Rng = secureRng
): T[] {
  if (!Number.isInteger(count) || count < 0)
    throw new Error(`invalid deal count: ${count}`);
  if (count > 0 && items.length === 0)
    throw new Error("cannot deal from an empty deck");
  const out: T[] = [];
  while (out.length < count)
    out.push(...shuffled(items, rng).slice(0, count - out.length));
  return out;
}
