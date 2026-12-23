/** איזה מדריך מוצג, ומה כבר נעשה בו. קוד טהור. */
import type { ConstellationSession } from "@shared/constellation";
import type { GuideScreen } from "./guideText";
import type { WHY } from "./sessionText";

export function guideScreen({
  step,
  page,
}: Pick<ConstellationSession, "step" | "page">): GuideScreen {
  if (step === "observing")
    return page === 0 ? "observing-table" : "observing-card";
  if (step === "closing")
    return (
      ["closing-sentence", "closing-resource", "closing-feeling"] as const
    )[page];
  return step;
}

/** המסכים שבהם שורת הפריסה שייכת למה שרואים. בשאר המסכים של אותו שלב היא מדברת על מסך אחר. */
const SPREAD_LINE: GuideScreen[] = [
  "placing",
  "observing-table",
  "adjusting",
  "closing-sentence",
];
export const showsSpreadLine = (screen: GuideScreen) =>
  SPREAD_LINE.includes(screen);

/** ה"למה" של השלב, רק במסך שהוא מסביר. */
export function whyStep(screen: GuideScreen): keyof typeof WHY | undefined {
  if (screen === "observing-card") return "observing";
  if (screen === "closing-sentence") return "closing";
  return screen === "intention" ||
    screen === "placing" ||
    screen === "adjusting"
    ? screen
    : undefined;
}

/** סימון "נעשה" לפי שורה. ריק במסכים שאין בהם מה למדוד. */
export function guideProgress(session: ConstellationSession): boolean[] {
  const { step, intention, feeling, table } = session;
  if (step === "intention")
    return [true, intention.trim() !== "", feeling.before !== null];
  if (step === "placing")
    return [
      table.waiting.length === 0 && table.placed.length > 0,
      // דמות מונחת עם rotation 0, ולכן כיוון אחר אומר שסובבו אותה
      table.placed.some(p => p.rotation !== 0),
      false,
    ];
  return [];
}

/** השורה שבה נמצאים: הראשונה שלא נעשתה. כשהכול נעשה, האחרונה (שם הכפתור להמשך). */
export function currentItem(progress: boolean[], length: number): number {
  if (!progress.length) return 0;
  const next = progress.indexOf(false);
  return next < 0 ? length - 1 : next;
}
