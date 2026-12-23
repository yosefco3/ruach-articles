/**
 * מה שנשלח לפירוש. זו רשימה סגורה. נשלחים: הפריסה, הקלפים, המקומות והכיוונים, ומה שהאדם
 * כתב וסימן בסשן: הכוונה, ההערה ליד כל דמות, המשפטים שנאמרו (ולאיזו דמות) וסימון התחושה.
 * לא נשלחים: השמות האישיים שניתנו לדמויות, "משהו שתרצה לזכור", התוספות המאוחרות והפירוש
 * שכבר התקבל. השרת דוחה כל שדה נוסף.
 */
import { saidSentences } from "./session";
import type { Size } from "./table";
import type { ConstellationSession, Placement } from "./types";

export interface SentFigure {
  n: number; // מספר הדמות בשליחה, כדי לזהות אותה לפני ואחרי
  cardId: string;
  x: number;
  y: number;
  rotation: number;
  movementCardId?: string;
  note?: string; // רק בדמויות של `after`
}

export interface InterpretationRequest {
  spreadId: string;
  // היחס של השולחן: בלעדיו אי אפשר לדעת מי פונה אל מי
  sizeBefore: Size;
  sizeAfter: Size;
  before: SentFigure[];
  after: SentFigure[];
  intention?: string;
  sentences?: { cardId: string; to?: number }[]; // רק משפטים שנאמרו, לפי הסדר; `to` הוא ה-n ב-`after`
  feeling?: { before: number | null; after: number | null };
  resourceCardId?: string;
}

/** כמה דמויות נשלחות לכל היותר. השרת דוחה יותר מזה. */
export const MAX_SENT_FIGURES = 40;
/** אורכי הטקסט, כמו בתיבות הכתיבה. */
export const MAX_SENT_INTENTION = 500;
export const MAX_SENT_NOTE = 2000;

const DEFAULT_SIZE: Size = { width: 390, height: 620 };
const clamp = (n: number) => Math.min(10_000, Math.max(100, Math.round(n)));
const sendText = (text: string | undefined, max: number) =>
  text?.trim().slice(0, max) || undefined;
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
  const send = (p: Placement): SentFigure => ({
    n: keys.indexOf(key(p)) + 1,
    cardId: p.cardId,
    x: p.x,
    y: p.y,
    rotation: p.rotation,
    ...(p.movementCardId && { movementCardId: p.movementCardId }),
  });
  const sendWithNote = (p: Placement): SentFigure => {
    const note = sendText(
      p.note ?? s.table.placed.find(o => key(o) === key(p))?.note,
      MAX_SENT_NOTE
    );
    return { ...send(p), ...(note && { note }) };
  };
  const intention = sendText(s.intention, MAX_SENT_INTENTION);
  const sentences = saidSentences(s)
    .slice(0, MAX_SENT_FIGURES)
    .map(({ cardId, targetId }) => {
      const target = final.find(p => p.id === targetId);
      return { cardId, ...(target && { to: send(target).n }) };
    });
  const { before, after } = s.feeling;
  return {
    spreadId: s.spreadId,
    sizeBefore: sendSize(s.tableSize),
    sizeAfter: sendSize(s.adjustedSize ?? s.tableSize),
    before: initial.map(send),
    after: final.map(sendWithNote),
    ...(intention && { intention }),
    ...(sentences.length && { sentences }),
    ...((before !== null || after !== null) && { feeling: { before, after } }),
    ...(s.resourceCardId && { resourceCardId: s.resourceCardId }),
  };
}
