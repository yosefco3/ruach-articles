/**
 * מה שנשלח לפירוש. זו רשימה סגורה: קלפים, מקומות וכיוונים. השם האישי, ההערות, הכוונה
 * וסימון התחושה לא עוברים דרך כאן, והשרת דוחה כל שדה נוסף.
 */
import type { Size } from "./table";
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
  // היחס של השולחן: בלעדיו אי אפשר לדעת מי פונה אל מי
  sizeBefore: Size;
  sizeAfter: Size;
  before: SentFigure[];
  after: SentFigure[];
  sentenceCardId?: string;
  resourceCardId?: string;
}

/** כמה דמויות נשלחות לכל היותר. השרת דוחה יותר מזה. */
export const MAX_SENT_FIGURES = 40;

const DEFAULT_SIZE: Size = { width: 390, height: 620 };
const clamp = (n: number) => Math.min(10_000, Math.max(100, Math.round(n)));
const sendSize = (size: Size | null | undefined): Size => ({
  width: clamp((size ?? DEFAULT_SIZE).width),
  height: clamp((size ?? DEFAULT_SIZE).height),
});

export function interpretationRequest(
  s: ConstellationSession
): InterpretationRequest {
  // מזהה של דמות שהוסרה יכול לחזור אצל דמות אחרת שנוספה, ולכן גם הקלף חלק מהזיהוי
  const key = (p: Placement) => `${p.id} ${p.cardId}`;
  const initial = s.initialLayout.slice(0, MAX_SENT_FIGURES);
  const final = s.finalLayout.slice(0, MAX_SENT_FIGURES);
  const keys = Array.from(new Set([...initial, ...final].map(key)));
  const sentenceCardId = s.sentences.find(e => e.said)?.cardId;
  const send = (p: Placement): SentFigure => ({
    n: keys.indexOf(key(p)) + 1,
    cardId: p.cardId,
    x: p.x,
    y: p.y,
    rotation: p.rotation,
    ...(p.movementCardId && { movementCardId: p.movementCardId }),
  });
  return {
    spreadId: s.spreadId,
    sizeBefore: sendSize(s.tableSize),
    sizeAfter: sendSize(s.adjustedSize ?? s.tableSize),
    before: initial.map(send),
    after: final.map(send),
    ...(sentenceCardId && { sentenceCardId }),
    ...(s.resourceCardId && { resourceCardId: s.resourceCardId }),
  };
}
