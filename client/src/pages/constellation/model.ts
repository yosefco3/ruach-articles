/** לוגיקה טהורה של המסכים: קבוצות וחיפוש בחפיסה, חיתוך התמונה לעיגול, שמות וכיוונים בשולחן. */
import {
  ALL_CARDS,
  FIGURES,
  GAZE_STEP,
  getCard,
  getSpread,
  snapAngle,
  type CardFocus,
  type CardGroup,
  type ConstellationCard,
  type Spread,
} from "@shared/constellation";

export const GROUPS: readonly { id: CardGroup; title: string }[] = [
  { id: "figure", title: "דמויות" },
  { id: "movement", title: "תנועות נפש" },
  { id: "resource", title: "משאבים" },
  { id: "sentence", title: "משפטי ריפוי" },
];

/** הקבוצות שיש בהן תוצאה, לפי הסדר. חיפוש ריק מחזיר את כל החפיסה. */
export function searchDeck(query: string) {
  const q = query.trim();
  return GROUPS.map(g => ({
    ...g,
    cards: ALL_CARDS.filter(
      c => c.group === g.id && (!q || `${c.title} ${c.plain}`.includes(q))
    ),
  })).filter(g => g.cards.length > 0);
}

/** הקלף הפתוח לפי ה-query string (?card=mother). */
export function cardFromSearch(search: string): ConstellationCard | undefined {
  const id = new URLSearchParams(search).get("card");
  return id ? getCard(id) : undefined;
}

const IMAGE_RATIO = 1.5; // גובה התמונה ביחידות של רוחבה (2:3)

/** background-size/position שמציגים את הריבוע `focus` בתוך אלמנט ריבועי בכל גודל. */
export function focusBackground({ x, y, size }: CardFocus) {
  const pct = (start: number, full: number) =>
    full === size ? 0 : ((start - size / 2) / (full - size)) * 100;
  return {
    backgroundSize: `${100 / size}% auto`,
    backgroundPosition: `${pct(x, 1)}% ${pct(y, IMAGE_RATIO)}%`,
  };
}

/** השם שמוצג ליד הדמות: השם האישי, ובלעדיו שם הקלף. */
export function figureName(figure: { cardId: string; label?: string }): string {
  return figure.label ?? getCard(figure.cardId)?.title ?? "";
}

const GAZE_WORDS = [
  "למעלה",
  "למעלה וימינה",
  "ימינה",
  "למטה וימינה",
  "למטה",
  "למטה ושמאלה",
  "שמאלה",
  "למעלה ושמאלה",
];

/** כיוון החץ במילים, לקוראי מסך. */
export function gazeWords(rotation: number): string {
  return GAZE_WORDS[snapAngle(rotation) / GAZE_STEP];
}

/** הדמויות להוספה: קודם ההצעות של הפריסה, ואחריהן השאר לפי סדר החפיסה. */
export function figuresToAdd(spread: Spread): ConstellationCard[] {
  const suggested = spread.optionalFigures;
  return [
    ...FIGURES.filter(c => suggested.includes(c.id)),
    ...FIGURES.filter(c => !suggested.includes(c.id)),
  ];
}

/** הפריסה לפי ה-query string (?spread=lineage). ברירת המחדל היא "אמא". */
export function spreadFromSearch(search: string): Spread {
  const id = new URLSearchParams(search).get("spread") ?? "";
  return getSpread(id) ?? getSpread("mother")!;
}
