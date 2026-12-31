/**
 * מערכת בתוך מערכת: פתיחת שולחן בתוך דמות קבוצה, והתחלה מחדש מאותן דמויות.
 */
import { cardKey, usedIds } from "./cards";
import { addRikmaFigure, newRikmaSession } from "./session";
import { RIKMA_CARDS_PER_KEY, type RikmaSession } from "./types";

export function canOpenInside(s: RikmaSession, figureId: string): boolean {
  const figure = s.figures.find(f => f.id === figureId);
  if (!figure || figure.kind !== "group") return false;
  if (s.parentId !== undefined) return false;
  if (s.childId !== undefined) return false;
  const counts = new Map<string, number>();
  for (const c of s.cards) {
    if (c.kind !== "view") continue;
    if (c.from !== figureId && c.to !== figureId) continue;
    const key = cardKey(c.kind, c.from, c.to);
    const n = (counts.get(key) ?? 0) + 1;
    if (n >= RIKMA_CARDS_PER_KEY) return true;
    counts.set(key, n);
  }
  return false;
}

export function openInside(
  parent: RikmaSession,
  figureId: string,
  childId: string,
  now: number
): { parent: RikmaSession; child: RikmaSession } | null {
  if (!canOpenInside(parent, figureId)) return null;
  const figure = parent.figures.find(f => f.id === figureId);
  if (!figure) return null;
  const base = newRikmaSession(childId, now);
  const child: RikmaSession = {
    ...base,
    opening: "explore",
    parentId: parent.id,
    insideOf: { figureId, name: figure.name },
    usedCardIds: usedIds(parent),
  };
  return {
    parent: { ...parent, childId, updatedAt: now },
    child,
  };
}

export function restartFromScratch(
  s: RikmaSession,
  id: string,
  now: number
): RikmaSession {
  let next: RikmaSession = {
    ...newRikmaSession(id, now),
    opening: s.opening,
    intention: s.intention,
  };
  for (const f of s.figures) next = addRikmaFigure(next, f.name, f.kind, now);
  return next;
}
