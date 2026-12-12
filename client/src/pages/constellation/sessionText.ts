/**
 * הטקסטים של הסשן, והניסוח של תיאור השולחן. הנוסחים: feature-prompts/constellation/copy-m3.md.
 * התיאור מנוסח בלי פועל שמתאים למין של הדמות ("המבט של אמא פונה אליך"), כי השם האישי לא מגלה אותו.
 */
import type { Placement, SessionStep, TableFact } from "@shared/constellation";
import { figureName } from "./model";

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

const MAX_FACTS = 5;

/** העובדות במילים: קודם מה שקשור אל "אני", ואחריו השאר. */
export function factLines(
  facts: readonly TableFact[],
  placed: readonly Placement[]
): string[] {
  const figure = (id: string) => placed.find(p => p.id === id)!;
  const isMe = (id: string) => figure(id).cardId === "self";
  const name = (id: string) => (isMe(id) ? "אתה" : figureName(figure(id)));
  const gazeOf = (id: string) =>
    isMe(id) ? "המבט שלך" : `המבט של ${name(id)}`;
  const toward = (id: string) => (isMe(id) ? "אליך" : `אל ${name(id)}`);
  const between = (id: string) => (isMe(id) ? "בינך" : `בין ${name(id)}`);
  const join = (words: string[]) =>
    words.length < 2
      ? words.join("")
      : `${words.slice(0, -1).join(", ")} ו${words.at(-1)}`;

  const lines: { text: string; rank: number }[] = [];
  const add = (text: string, rank: number, ...ids: string[]) =>
    lines.push({ text, rank: ids.some(isMe) ? rank : rank + 10 });

  for (const fact of facts) {
    switch (fact.type) {
      case "mutual": {
        const [a, b] = isMe(fact.b) ? [fact.b, fact.a] : [fact.a, fact.b];
        add(`${gazeOf(a)} ו${gazeOf(b)} נפגשים.`, 0, a, b);
        break;
      }
      case "looksAt":
        add(
          `${gazeOf(fact.from)} פונה ${toward(fact.to)}.`,
          1,
          fact.from,
          fact.to
        );
        break;
      case "between": {
        const [a, b] = isMe(fact.b) ? [fact.b, fact.a] : [fact.a, fact.b];
        add(
          `על הקו ש${between(a)} ובין ${name(b)}: ${name(fact.id)}.`,
          -1,
          a,
          b,
          fact.id
        );
        break;
      }
      case "behind":
        // מי עומד מאחורי דמות אחרת הוא פרט שמעמיס; מציגים רק את מי שמאחוריך
        if (isMe(fact.id))
          add(`מאחוריך: ${join(fact.behind.map(name))}.`, 2, fact.id);
        break;
      case "far":
        add(`הדמות הכי רחוקה מהאחרות: ${name(fact.id)}.`, -7, fact.id);
        break;
    }
  }
  const unseen = facts.flatMap(f => (f.type === "unseen" ? [f.id] : []));
  const about = (id: string) => (isMe(id) ? "עליך" : `על ${name(id)}`);
  if (unseen.length > 3 && unseen.length < placed.length) {
    // רשימה ארוכה של מי שלא רואים קשה לקרוא: אומרים על מי כן מסתכלים
    const seen = placed.map(p => p.id).filter(id => !unseen.includes(id));
    add(`המבטים פונים רק ${join(seen.map(toward))}.`, -8);
    const me = unseen.find(isMe);
    if (me) add("איש לא מסתכל עליך.", 0, me);
  } else if (unseen.length && unseen.length < placed.length)
    add(`איש לא מסתכל ${join(unseen.map(about))}.`, -8);
  else if (unseen.length) add("אף דמות לא מסתכלת על דמות אחרת.", -8);

  return lines
    .sort((a, b) => a.rank - b.rank)
    .slice(0, MAX_FACTS)
    .map(l => l.text);
}
