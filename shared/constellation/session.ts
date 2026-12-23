/**
 * הסשן: מעבר בין ששת השלבים ומה נשמר בכל אחד. קוד טהור: בלי אחסון ובלי מסך.
 * כל שליפה אקראית נשמרת בסשן ברגע שנעשתה, כדי שהמשך אחרי סגירה יראה את אותם קלפים.
 */
import { secureRng, type Rng } from "../tarot/draw";
import { MOVEMENTS } from "./cards/movements";
import { RESOURCES } from "./cards/resources";
import { SENTENCES } from "./cards/sentences";
import { deal } from "./draw";
import { SPREADS } from "./spreads";
import { addFigure, startTable, type TableState } from "./table";
import type {
  ConstellationSession,
  Placement,
  SessionSentence,
  Spread,
} from "./types";

/** חלקי הסגירה: משפט, משאב, ואיך אני מרגיש עכשיו. */
export const CLOSING_PAGES = 3;
const SELF = "self";

/** מזהה אקראי. לא crypto.randomUUID, שלא קיים ב-http. */
const randomId = (rng: Rng) =>
  Array.from({ length: 16 }, () => Math.floor(rng() * 36).toString(36)).join(
    ""
  );

export function newSession(
  spread: Spread,
  now = Date.now(),
  rng: Rng = secureRng
): ConstellationSession {
  return {
    id: randomId(rng),
    createdAt: now,
    updatedAt: now,
    step: "intention",
    page: 0,
    spreadId: spread.id,
    intention: "",
    table: startTable(spread),
    tableSize: null,
    initialLayout: [],
    finalLayout: [],
    sentences: [],
    notes: "",
    lateNotes: [],
    feeling: { before: null, after: null },
  };
}

/** האם יש בסשן משהו שחבל לאבד. */
export function hasContent(s: ConstellationSession): boolean {
  return (
    s.step !== "intention" ||
    s.intention.trim() !== "" ||
    s.feeling.before !== null ||
    s.table.placed.length > 0
  );
}

/** החלפת פריסה לא מוחקת דמות שכבר הונחה; מתחלפות רק הדמויות שמחכות. */
export function changeSpread(
  s: ConstellationSession,
  spread: Spread
): ConstellationSession {
  if (s.spreadId === spread.id) return s;
  const { placed } = s.table;
  const table = [...spread.requiredFigures]
    .reverse()
    .filter(cardId => !placed.some(p => p.cardId === cardId))
    .reduce<TableState>((t, cardId) => addFigure(t, cardId), {
      placed,
      waiting: [],
    });
  return { ...s, spreadId: spread.id, table };
}

/** קלף תנועה לכל דמות שעוד אין לה, ובלי לחזור על קלף שכבר על השולחן. */
function dealMovements(placed: readonly Placement[], rng: Rng): Placement[] {
  const used = new Set(placed.map(p => p.movementCardId));
  const missing = placed.filter(p => !p.movementCardId).length;
  const fresh = MOVEMENTS.filter(m => !used.has(m.id));
  const cards = deal(fresh.length >= missing ? fresh : MOVEMENTS, missing, rng);
  return placed.map(p =>
    p.movementCardId ? p : { ...p, movementCardId: cards.shift()!.id }
  );
}

/** למי אומרים את המשפט: הדמות הראשונה של הפריסה שאינה "אני", אם היא על השולחן. */
function defaultTarget({ spreadId, table }: ConstellationSession) {
  const others = table.placed.filter(p => p.cardId !== SELF);
  const order = SPREADS.find(s => s.id === spreadId)?.requiredFigures ?? [];
  const first = order
    .map(cardId => others.find(p => p.cardId === cardId))
    .find(Boolean);
  return (first ?? others[0])?.id;
}

const otherThan = <T extends { id: string }>(
  cards: readonly T[],
  id: string | undefined,
  rng: Rng
) =>
  deal(
    cards.filter(c => c.id !== id),
    1,
    rng
  )[0].id;

/** קלף משפט שאינו `current`, ורצוי כזה שאין לו עדיין מקום ב-`others`. */
function freshSentence(
  others: readonly SessionSentence[],
  current: string | undefined,
  rng: Rng
) {
  const used = new Set(others.map(e => e.cardId));
  const fresh = SENTENCES.filter(c => c.id !== current && !used.has(c.id));
  return otherThan(fresh.length ? fresh : SENTENCES, current, rng);
}

/** מחליף את המשפט שעל המסך. משפט חדש עוד לא נאמר. */
function replaceLast(
  s: ConstellationSession,
  cardId: string
): ConstellationSession {
  const last = s.sentences.at(-1);
  const targetId = last ? last.targetId : defaultTarget(s);
  return {
    ...s,
    sentences: [...s.sentences.slice(0, -1), { targetId, cardId }],
  };
}

/** משפט אחר, שאינו המשפט שמוצג עכשיו. */
export const redrawSentence = (
  s: ConstellationSession,
  rng: Rng = secureRng
): ConstellationSession =>
  replaceLast(
    s,
    freshSentence(s.sentences.slice(0, -1), s.sentences.at(-1)?.cardId, rng)
  );

/** המשתמש בחר משפט מהרשימה. */
export const pickSentence = (
  s: ConstellationSession,
  cardId: string
): ConstellationSession => replaceLast(s, cardId);

/** המשתמש בחר דמות: המשפט שלה עובר למסך, או שהיא מקבלת משפט. */
export function sentenceFor(
  s: ConstellationSession,
  targetId: string,
  rng: Rng = secureRng
): ConstellationSession {
  const { sentences } = s;
  const last = sentences.at(-1);
  const own = sentences.find(e => e.targetId === targetId);
  if (own) {
    if (own === last) return s;
    const said = sentences.filter(e => e !== own && e.said);
    return { ...s, sentences: [...said, own] };
  }
  if (last && !last.said)
    return {
      ...s,
      sentences: [...sentences.slice(0, -1), { ...last, targetId }],
    };
  const cardId = freshSentence(sentences, undefined, rng);
  return { ...s, sentences: [...sentences, { targetId, cardId }] };
}

export const saidSentences = (s: ConstellationSession) =>
  s.sentences.filter(e => e.said);

/** הדמויות שעוד לא נאמר להן משפט. */
export function sentenceTargetsLeft(s: ConstellationSession): Placement[] {
  const said = new Set(saidSentences(s).map(e => e.targetId));
  return s.table.placed.filter(p => p.cardId !== SELF && !said.has(p.id));
}

/** כניסה לסגירה: נשארים המשפטים לדמויות שעדיין על השולחן, ויש לפחות אחד. */
function keepSentences(
  s: ConstellationSession,
  rng: Rng
): ConstellationSession {
  const ids = new Set(s.table.placed.map(p => p.id));
  const sentences = s.sentences.filter(
    e => e.targetId === undefined || ids.has(e.targetId)
  );
  return sentences.length
    ? { ...s, sentences }
    : redrawSentence({ ...s, sentences }, rng);
}

/** "אמרתי": נשארים במסך המשפט כל עוד יש דמות שלא נאמר לה. */
function saySentence(s: ConstellationSession): ConstellationSession {
  const last = s.sentences.at(-1);
  if (!last || last.said) return { ...s, page: 1 };
  const next: ConstellationSession = {
    ...s,
    sentences: [...s.sentences.slice(0, -1), { ...last, said: true }],
  };
  return sentenceTargetsLeft(next).length ? next : { ...next, page: 1 };
}

/** סשן שנשמר במכשיר לפני שהיה משפט לכל דמות. */
type StoredSession = ConstellationSession & {
  sentenceCardIds?: string[];
  sentenceTargetId?: string;
};

export function upgradeSession(raw: StoredSession): ConstellationSession {
  if (raw.sentences) return raw;
  const { sentenceCardIds, sentenceTargetId, ...s } = raw;
  const cardId = sentenceCardIds?.[0];
  const said = s.step === "saved" || (s.step === "closing" && s.page > 0);
  const entry: SessionSentence | undefined = cardId
    ? { targetId: sentenceTargetId, cardId, ...(said && { said }) }
    : undefined;
  return { ...s, sentences: entry ? [entry] : [] };
}

export const redrawResource = (
  s: ConstellationSession,
  rng: Rng = secureRng
): ConstellationSession => ({
  ...s,
  resourceCardId: otherThan(RESOURCES, s.resourceCardId, rng),
});

/** אפשר להמשיך: בלי דמות על השולחן אין על מה להסתכל. */
export function canGoNext(s: ConstellationSession): boolean {
  if (s.step === "saved") return false;
  return s.step === "intention" || s.table.placed.length > 0;
}

/** אחרי שהתחיל התיקון לא חוזרים להצבה: "איך היה" הוא מה שהונח בהתחלה. */
export function canGoBack(s: ConstellationSession): boolean {
  if (s.step === "intention" || s.step === "saved") return false;
  if (s.step === "adjusting" && s.table.placed.length === 0) return false;
  return !(s.step === "observing" && s.page === 0 && s.finalLayout.length > 0);
}

export function goNext(
  s: ConstellationSession,
  rng: Rng = secureRng
): ConstellationSession {
  if (!canGoNext(s)) return s;
  const { placed } = s.table;
  switch (s.step) {
    case "intention":
      return { ...s, step: "placing", page: 0 };
    case "placing": {
      const dealt = dealMovements(placed, rng);
      return {
        ...s,
        step: "observing",
        page: 0,
        table: { ...s.table, placed: dealt },
        initialLayout: dealt,
      };
    }
    case "observing":
      // עמוד 0 הוא השולחן כולו, ואחריו עמוד לכל דמות
      return s.page < placed.length
        ? { ...s, page: s.page + 1 }
        : { ...s, step: "adjusting", page: 0 };
    case "adjusting": {
      const next = keepSentences(
        { ...s, step: "closing", page: 0, finalLayout: placed },
        rng
      );
      return next.resourceCardId ? next : redrawResource(next, rng);
    }
    case "closing":
      if (s.page === 0) return saySentence(s);
      return s.page < CLOSING_PAGES - 1
        ? { ...s, page: s.page + 1 }
        : { ...s, step: "saved", page: 0 };
    default:
      return s;
  }
}

export function goBack(
  s: ConstellationSession,
  rng: Rng = secureRng
): ConstellationSession {
  if (!canGoBack(s)) return s;
  if (s.page > 0) return { ...s, page: s.page - 1 };
  switch (s.step) {
    case "placing":
      return { ...s, step: "intention" };
    case "observing":
      return { ...s, step: "placing" };
    case "adjusting": {
      // דמות שנוספה בתיקון מקבלת קלף, כי עכשיו מסתכלים גם עליה
      const placed = dealMovements(s.table.placed, rng);
      return {
        ...s,
        step: "observing",
        page: placed.length,
        table: { ...s.table, placed },
        finalLayout: placed,
      };
    }
    case "closing":
      return { ...s, step: "adjusting" };
    default:
      return s;
  }
}

export function setFigureNote(
  s: ConstellationSession,
  id: string,
  note: string
): ConstellationSession {
  const placed = s.table.placed.map(p =>
    p.id === id ? { ...p, note: note.trim() || undefined } : p
  );
  return { ...s, table: { ...s.table, placed } };
}
