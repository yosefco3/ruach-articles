/**
 * הטקסטים של הסשן. הנוסחים: feature-prompts/constellation/copy-m3.md.
 */
import type { SessionStep } from "@shared/constellation";

export const STEP_TITLES: Record<SessionStep, string> = {
  intention: "כוונה",
  placing: "הצבה",
  observing: "התבוננות",
  adjusting: "תיקון",
  closing: "סגירה",
  saved: "שמירה",
};

export const WHY = {
  intention: "משפט אחד עוזר לזכור בסוף עם מה התחלת. אפשר גם להשאיר ריק.",
  placing: "המקום הראשון שעולה לך הוא התמונה שלך עכשיו. אחר כך יהיה זמן לחשוב.",
  observing:
    "הקלף נשלף באקראי. הוא לא יודע עליך כלום, והוא נותן לך שאלה לשאול על הדמות.",
  adjusting:
    "הזזה של דמות אחת יכולה לשנות את מה שאתה מרגיש כלפי אחרת. התמונה הראשונה נשמרת, ואפשר לחזור ולראות אותה.",
  closing:
    "כשאומרים משפט בקול, שומעים אם הוא נכון לך. אם הוא לא נכון, מחליפים.",
} as const;

export const PLACING_LINE = "אל תחשוב. הנח כל דמות איפה שהיא מרגישה לך נכון.";

export const METHOD_NAME =
  "קונסטלציה משפחתית היא שיטה שפיתח ברט הלינגר. מציבים את בני המשפחה במרחב ומסתכלים על הקשרים ביניהם. המשפטים כאן הם הדרך שבה השיטה רואה את הדברים. אפשר לקחת מהם רק את מה שמתאים לך.";

/** אחרי המשפטים האלה, שנאמרים למי שמת, שורת ער"ן מופיעה גם ליד המשפט עצמו. */
export const GRIEF_SENTENCES = ["bless-me-if-i-live", "i-stay-a-while"];
