/**
 * קלפי הטארוט של "ריקמת הרוח": מי יכול למשוך קלף, מאיזה מפתח, ומתי.
 * אותו מנוע שליפה כמו בחפיסה (shared/tarot/draw.ts); קלף שנמשך נשאר עד הסוף.
 */
import { CARDS } from "../tarot/cards";
import { drawMore, secureRng, type Rng } from "../tarot/draw";
import { sameSpot, spotsOf } from "./session";
import {
  RIKMA_CARDS_PER_KEY,
  type RikmaCard,
  type RikmaSession,
} from "./types";

export function cardKey(
  kind: RikmaCard["kind"],
  from: string,
  to?: string
): string {
  return kind === "figure" ? `figure:${from}` : `view:${from}>${to ?? ""}`;
}

export function cardsOfKey(s: RikmaSession, key: string): RikmaCard[] {
  return s.cards
    .filter(c => cardKey(c.kind, c.from, c.to) === key)
    .sort((a, b) => a.seq - b.seq);
}

export function usedIds(s: RikmaSession): string[] {
  return [...s.usedCardIds, ...s.cards.map(c => c.cardId)];
}

export type DrawBlock =
  | "step"
  | "not-placed"
  | "same"
  | "unknown"
  | "limit"
  | "no-move"
  | "deck";

export type DrawCheck = { ok: true } | { ok: false; reason: DrawBlock };

export function canDraw(
  s: RikmaSession,
  kind: RikmaCard["kind"],
  from: string,
  to?: string
): DrawCheck {
  if (s.step !== "observing" && s.step !== "adjusting")
    return { ok: false, reason: "step" };
  if (s.table.waiting.length > 0) return { ok: false, reason: "not-placed" };
  const placed = new Set(s.table.placed.map(p => p.id));
  const involved =
    kind === "figure" ? [from] : to === undefined ? [from] : [from, to];
  if (involved.some(id => !placed.has(id)))
    return { ok: false, reason: "unknown" };
  if (kind === "view" && (!to || from === to))
    return { ok: false, reason: "same" };
  const key = cardKey(kind, from, to);
  const cards = cardsOfKey(s, key);
  if (cards.length >= RIKMA_CARDS_PER_KEY)
    return { ok: false, reason: "limit" };
  const last = cards[cards.length - 1];
  if (last) {
    const now = spotsOf(s, involved);
    const moved = involved.some(id => {
      const prev = last.spots[id];
      const cur = now[id];
      return !prev || !cur || !sameSpot(prev, cur);
    });
    if (!moved) return { ok: false, reason: "no-move" };
  }
  if (new Set(usedIds(s)).size >= CARDS.length)
    return { ok: false, reason: "deck" };
  return { ok: true };
}

export function drawCard(
  s: RikmaSession,
  kind: RikmaCard["kind"],
  from: string,
  to?: string,
  now: number = Date.now(),
  rng: Rng = secureRng
): RikmaSession {
  if (!canDraw(s, kind, from, to).ok) return s;
  const [drawn] = drawMore(usedIds(s), 1, rng);
  if (!drawn) return s;
  const key = cardKey(kind, from, to);
  const seq = cardsOfKey(s, key).length + 1;
  const ids = kind === "view" ? [from, to as string] : [from];
  const card: RikmaCard = {
    cardId: drawn.card.id,
    kind,
    from,
    ...(kind === "view" ? { to } : {}),
    seq,
    at: now,
    step: s.step,
    spots: spotsOf(s, ids),
  };
  return { ...s, updatedAt: now, cards: [...s.cards, card] };
}

export function viewPairs(
  s: RikmaSession
): { from: string; to: string; cards: RikmaCard[] }[] {
  const pairs = new Map<
    string,
    { from: string; to: string; cards: RikmaCard[] }
  >();
  for (const c of s.cards) {
    if (c.kind !== "view" || c.to === undefined) continue;
    const key = cardKey(c.kind, c.from, c.to);
    const entry = pairs.get(key);
    if (entry) entry.cards.push(c);
    else pairs.set(key, { from: c.from, to: c.to, cards: [c] });
  }
  return Array.from(pairs.values()).map(p => ({
    ...p,
    cards: [...p.cards].sort((a, b) => a.seq - b.seq),
  }));
}
