/**
 * מה שנשלח לפירוש. זו רשימה סגורה: קלפים, מקומות וכיוונים. השם האישי, ההערות, הכוונה
 * וסימון התחושה לא עוברים דרך כאן, והשרת דוחה כל שדה נוסף.
 */
import type { ConstellationSession, Placement } from "./types";

export interface SentFigure {
  n: number; // מספר הדמות בשליחה, כדי לזהות אותה לפני ואחרי
  cardId: string;
  x: number;
  y: number;
  rotation: number;
  movementCardId?: string;
}

export interface InterpretationRequest {
  spreadId: string;
  size: { width: number; height: number }; // היחס של השולחן: בלעדיו אי אפשר לדעת מי פונה אל מי
  before: SentFigure[];
  after: SentFigure[];
  sentenceCardId?: string;
  resourceCardId?: string;
}

export function interpretationRequest(
  s: ConstellationSession
): InterpretationRequest {
  const ids = Array.from(
    new Set([...s.initialLayout, ...s.finalLayout].map(p => p.id))
  );
  const send = (p: Placement): SentFigure => ({
    n: ids.indexOf(p.id) + 1,
    cardId: p.cardId,
    x: p.x,
    y: p.y,
    rotation: p.rotation,
    ...(p.movementCardId && { movementCardId: p.movementCardId }),
  });
  const size = s.tableSize ?? { width: 390, height: 620 };
  return {
    spreadId: s.spreadId,
    size: { width: Math.round(size.width), height: Math.round(size.height) },
    before: s.initialLayout.map(send),
    after: s.finalLayout.map(send),
    ...(s.sentenceCardIds[0] && { sentenceCardId: s.sentenceCardIds[0] }),
    ...(s.resourceCardId && { resourceCardId: s.resourceCardId }),
  };
}
