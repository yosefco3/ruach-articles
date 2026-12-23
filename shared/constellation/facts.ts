/**
 * תיאור השולחן במילים, לעמוד ולפירוש. מנוסח בלי פועל שמתאים למין של הדמות
 * ("המבט של אמא פונה אליך"), כי השם האישי לא מגלה אותו.
 */
import type { TableFact } from "./describe";
import type { Placement } from "./types";

/** העובדות במילים: קודם מה שקשור אל "אני", ואחריו השאר. `nameOf` נותן את שם הדמות. */
export function factLines(
  facts: readonly TableFact[],
  placed: readonly Placement[],
  nameOf: (figure: Placement) => string,
  max = 5
): string[] {
  const figure = (id: string) => placed.find(p => p.id === id)!;
  const isMe = (id: string) => figure(id).cardId === "self";
  const name = (id: string) => (isMe(id) ? "אתה" : nameOf(figure(id)));
  const gazeOf = (id: string) =>
    isMe(id) ? "המבט שלך" : `המבט של ${name(id)}`;
  const toward = (id: string) => (isMe(id) ? "אליך" : `אל ${name(id)}`);
  const ofWhom = (id: string) => (isMe(id) ? "שלך" : `של ${name(id)}`);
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
      case "looksToward": {
        const [a, b] = isMe(fact.to[1]) ? [fact.to[1], fact.to[0]] : fact.to;
        add(
          `${gazeOf(fact.from)} פונה לכיוון ${ofWhom(a)} ו${ofWhom(b)}.`,
          1,
          fact.from,
          a,
          b
        );
        break;
      }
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
    .slice(0, max)
    .map(l => l.text);
}
