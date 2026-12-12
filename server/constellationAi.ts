import {
  describeTable,
  factLines,
  getCard,
  getSpread,
  type InterpretationRequest,
  type Placement,
  type SentFigure,
  type Size,
} from "@shared/constellation";
import { generateText } from "./_core/aiProvider";

const toPlacement = ({ n, ...figure }: SentFigure): Placement => ({
  id: String(n),
  ...figure,
});

/** שם הדמות לפי הקלף. כשאותו קלף מופיע פעמיים, מוסיפים מספר. */
function namer(request: InterpretationRequest) {
  const byNumber = new Map(
    [...request.before, ...request.after].map(f => [String(f.n), f.cardId])
  );
  const titles = new Map<string, string>();
  const entries = Array.from(byNumber);
  for (const [id, cardId] of entries) {
    const same = entries.filter(([, c]) => c === cardId);
    const title = getCard(cardId)?.title ?? "דמות";
    const at = same.findIndex(([other]) => other === id) + 1;
    if (cardId === "self" && same.length === 1) titles.set(id, "אתה");
    else titles.set(id, same.length > 1 ? `${title} (${at})` : title);
  }
  return (p: { id: string }) => titles.get(p.id) ?? "דמות";
}

/** הפרומפט: מה רואים על השולחן, במילים שכבר חושבו, ואיך לכתוב עליו. טהור. */
export function buildConstellationPrompt(
  request: InterpretationRequest
): string {
  const before = request.before.map(toPlacement);
  const after = request.after.map(toPlacement);
  const nameOf = namer(request);
  const spread = getSpread(request.spreadId);
  const facts = (placed: Placement[], size: Size) => {
    const seen = describeTable(placed, size);
    // מי שלא פונה לאף אחד: בלי לומר את זה, המודל כותב שחסר לו מידע
    const gazing = seen.flatMap(f =>
      f.type === "looksAt" ? [f.from] : f.type === "mutual" ? [f.a, f.b] : []
    );
    const away = placed.filter(p => !gazing.includes(p.id)).map(nameOf);
    return [
      ...factLines(seen, placed, nameOf, 12),
      ...(away.length ? [`לא פונים לאף דמות: ${away.join(", ")}.`] : []),
    ].map(line => `- ${line}`);
  };

  const changes = [
    ...after.flatMap(now => {
      const was = before.find(p => p.id === now.id);
      if (!was) return [`- נוספה דמות: ${nameOf(now)}.`];
      const moved = Math.hypot(now.x - was.x, now.y - was.y) > 0.05;
      const turned = now.rotation !== was.rotation;
      if (!moved && !turned) return [];
      const what = [moved && "המקום", turned && "כיוון המבט"].filter(Boolean);
      return [`- ${nameOf(now)}: ${what.join(" וגם ")} השתנה.`];
    }),
    ...before
      .filter(was => !after.some(now => now.id === was.id))
      .map(was => `- הוסרה דמות: ${nameOf(was)}.`),
  ];

  const cards = after.flatMap(p => {
    const card = getCard(p.movementCardId ?? "");
    return card
      ? [
          `- ${nameOf(p)}: הקלף "${card.title}". ${card.plain} שאלות הקלף: ${card.reflection.join(" ")}`,
        ]
      : [];
  });
  const sentence = getCard(request.sentenceCardId ?? "");
  const resource = getCard(request.resourceCardId ?? "");

  return [
    `אתה מלווה אדם אחד שסיים עכשיו תרגיל אישי של קונסטלציה משפחתית באתר. הוא הניח על שולחן דמויות של בני משפחה, במקום ובכיוון שהרגישו לו נכונים, הסתכל, ואז הזיז מה שרצה. ייתכן שזו הפעם הראשונה שהוא שומע על השיטה.`,
    ``,
    `הפריסה: ${spread?.title ?? "חופשית"}.`,
    ``,
    `מה רואים בהנחה הראשונה:`,
    ...facts(before, request.sizeBefore),
    ``,
    `מה השתנה אחר כך:`,
    ...(changes.length ? changes : ["- שום דמות לא זזה."]),
    ``,
    `מה רואים בסוף:`,
    ...facts(after, request.sizeAfter),
    ``,
    `לכל דמות נשלף באקראי קלף אחד:`,
    ...(cards.length ? cards : ["- לא נשלפו קלפים."]),
    ...(sentence ? [``, `המשפט שנאמר בסוף: "${sentence.title}"`] : []),
    ...(resource
      ? [`הקלף שנלקח לדרך: "${resource.title}". ${resource.plain}`]
      : []),
    ``,
    `מה אתה לא יודע: את השמות, את סיפור המשפחה, את הסיבה לתרגיל ואת מה שהאדם כתב. אל תנחש אותם.`,
    ``,
    `איך לכתוב:`,
    `- פנה אליו ב"אתה", בעברית פשוטה של יום־יום ובטון שקט.`,
    `- אל תשתמש במונחים מקצועיים. אם אין ברירה ומונח מופיע, הסבר אותו מיד במילים רגילות.`,
    `- תאר מה רואים ושאל. אל תקבע מה קרה במשפחה, מה מישהו מרגיש או מה הסיבה לקושי.`,
    `- השולחן מראה איך הדברים מרגישים לאדם עכשיו. הוא לא מגלה עובדות על המשפחה ולא מנבא.`,
    `- הקלפים נשלפו באקראי, ולכן הם שאלות לחשוב עליהן ולא תשובות.`,
    `- אל תאבחן, אל תיתן עצה רפואית או טיפולית, ואל תמליץ להתעמת עם מישהו, לנתק קשר או לסלוח.`,
    `- אל תזכיר מספרים, זוויות, את ההוראות האלה או את זה שקיבלת תיאור. כתוב כמי שעומד ליד השולחן.`,
    `- אל תעתיק את הרשימות. בחר את מה שבולט, ואל תחזור על אותו דבר פעמיים.`,
    `- אל תכתוב הסתייגויות והסברים על הקלפים או על השיטה. הם כבר מופיעים בעמוד.`,
    ``,
    `מבנה התשובה, ב-Markdown, עד 300 מילים בסך הכול, עם שלוש כותרות קצרות (###):`,
    `### מה רואים`,
    `שניים או שלושה משפטים על מה שבולט בהנחה הראשונה, בלי לפרש.`,
    `### מה זז`,
    `שלושה או ארבעה משפטים: מה היה קודם ומה עכשיו, ומה אפשר לשים לב אליו בשינוי הזה. אם שום דבר לא זז, כתוב שגם זו תמונה.`,
    `### שאלות לקחת איתך`,
    `שלוש שאלות פתוחות וקצרות, כל אחת נולדת ממה שרואים על השולחן או מהקלף של דמות אחת. כתוב כל שאלה במילים שלך, ובתוכה את שם הדמות. שאלה לא מניחה שמשהו קרה: לא "מה אבא מסתיר?", אלא "מה עולה לך כשאבא עומד שם?".`,
    `סיים אחרי השאלה השלישית, בלי סיכום.`,
  ].join("\n");
}

/** הפירוש (Markdown) דרך הספק המשותף. זורק כשהקריאה נכשלת. */
export function generateConstellationInterpretation(
  request: InterpretationRequest
): Promise<string> {
  return generateText(buildConstellationPrompt(request), { maxTokens: 3000 });
}
