/** לוגיקה טהורה של מסך החפיסה: קבוצות, חיפוש וחיתוך התמונה לעיגול של דמות על השולחן. */
import {
  ALL_CARDS,
  getCard,
  type CardFocus,
  type CardGroup,
  type ConstellationCard,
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
