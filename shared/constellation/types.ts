/**
 * "השדה": טיפוסים לכלי הקונסטלציה. קוד טהור משותף, בלי UI ובלי אחסון.
 * הסשנים נשמרים רק במכשיר של המשתמש, ולכן Session הוא גם מבנה הגיבוי ב-JSON.
 */

import type { Size, TableState } from "./table";

export type CardGroup = "figure" | "movement" | "resource" | "sentence";

/** החלק של התמונה שמוצג בעיגול על השולחן. כל הערכים הם חלק מרוחב התמונה. */
export interface CardFocus {
  x: number;
  y: number;
  size: number;
}

export interface ConstellationCard {
  id: string; // slug באנגלית, תואם לשם קובץ התמונה
  group: CardGroup;
  title: string;
  plain: string; // משפט למי שלא מכיר את השיטה; מוצג בכל מצב תצוגה
  systemic: string; // השפה של קונסטלציה, 2-3 משפטים
  reflection: string[]; // 2-3 שאלות
  image?: string; // נתיב ציבורי; לקלפי משפט אין תמונה
  focus?: CardFocus; // לדמויות בלבד
}

/** השלבים שבהם הפריסה נותנת הנחיה משלה. */
export type GuidedStep = "placing" | "observing" | "adjusting" | "closing";

export interface Spread {
  id: string;
  title: string;
  plain: string; // למי הפריסה מתאימה
  intentionPrompt: string; // שאלה שעוזרת לנסח כוונה
  intentionExample: string; // כוונה לדוגמה, למי שלא יודע איך להתחיל
  requiredFigures: string[]; // מזהי דמויות שמונחות אוטומטית
  optionalFigures: string[]; // הצעות להוספה
  guidance: Record<GuidedStep, string>;
}

export interface Placement {
  id: string; // מזהה ההצבה: אותו קלף יכול להופיע פעמיים (שני אחים)
  cardId: string;
  x: number; // 0..1 משמאל לימין, בתוך השטח שמותר לעמוד בו (TABLE_INSET ב-table.ts)
  y: number; // 0..1 מלמעלה למטה, באותו שטח
  rotation: number; // לאן הדמות מסתכלת: 0 = למעלה, במעלות עם כיוון השעון
  label?: string; // שם אישי, למשל "סבתא רחל"; לא יוצא מהמכשיר
  movementCardId?: string;
  note?: string; // יוצא מהמכשיר רק בבקשת פירוש (interpretation.ts)
}

export const SESSION_STEPS = [
  "intention",
  "placing",
  "observing",
  "adjusting",
  "closing",
  "saved",
] as const;
export type SessionStep = (typeof SESSION_STEPS)[number];

/** משפט שנאמר, או שעומד להיאמר, לדמות אחת. */
export interface SessionSentence {
  targetId?: string; // Placement.id של הדמות שאליה אומרים את המשפט; ריק כשאין על השולחן דמות חוץ מ"אני"
  cardId: string; // קלף מקבוצת sentence
  said?: true; // נקבע ב"אמרתי"
}

export interface ConstellationSession {
  id: string;
  createdAt: number;
  updatedAt: number;
  step: SessionStep; // כדי להמשיך מאותה נקודה אחרי סגירה
  page: number; // העמוד בתוך השלב: הדמות בהתבוננות, או החלק של הסגירה
  spreadId: string;
  intention: string;
  table: TableState; // השולחן כמו שהוא עכשיו, כולל הדמויות שעוד מחכות
  tableSize: Size | null; // גודל השולחן במסך: המרחקים והזוויות מחושבים לפיו
  adjustedSize?: Size; // גודל השולחן בתיקון, שבו ההוראה תופסת שורה והשולחן נמוך יותר
  initialLayout: Placement[]; // כמו שהונח, לפני התיקון
  finalLayout: Placement[]; // ריק עד סוף התיקון
  sentences: SessionSentence[]; // האחרון הוא זה שעל המסך, ורק הוא יכול להיות שעוד לא נאמר
  resourceCardId?: string;
  notes: string;
  lateNotes: { at: number; text: string }[];
  aiRequested?: true; // נשלחה בקשת פירוש, גם אם הפירוש לא הגיע
  aiInterpretation?: string; // הפירוש שהתקבל. נשמר רק במכשיר
  feeling: { before: number | null; after: number | null }; // 1..10
}
