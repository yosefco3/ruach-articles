/**
 * טקסטי הפתיחה של "השדה" והסצנות שמדגימות אותם על השולחן. הנוסח אושר ב-2026-12-12 (סקיצה B).
 * כל סצנה מתארת את מיקום הדמויות (0..1) ואת כיוון המבט, באותה שפה של Placement.
 */
import type { Placement } from "@shared/constellation";

export type ScenePlacement = Pick<Placement, "cardId" | "x" | "y" | "rotation">;

export interface Scene {
  placements: ScenePlacement[];
  alt: string; // תיאור השולחן לקוראי מסך
}

const at = (
  cardId: string,
  x: number,
  y: number,
  rotation: number
): ScenePlacement => ({ cardId, x, y, rotation });

/** הדמויות שמופיעות בפתיחה; כולן נשארות ב-DOM וזזות בין הסצנות. */
export const INTRO_FIGURES = ["self", "mother", "father"] as const;

export const INTRO_STEPS = [
  {
    title: "איפה היית מניח את אמא?",
    text: "אם היית צריך להניח אותה על שולחן: קרוב אליך או בקצה? מסתכלת עליך או הצידה? לרוב התשובה מגיעה לפני שחושבים עליה. מכאן מתחילים.",
    next: "איך זה עובד",
    scene: {
      placements: [at("self", 0.5, 0.66, 0), at("mother", 0.5, 0.28, 120)],
      alt: "שולחן. הדמות שלך מסתכלת אל אמא, ואמא מסתכלת הצידה.",
    },
  },
  {
    title: "עכשיו מזיזים",
    text: "כשכולם על השולחן, מזיזים דמות אחת וחוזרים להסתכל. לפעמים צעד קטן של אבא משנה את כל התמונה. בסוף אומרים לאחת הדמויות משפט אחד בקול.",
    next: "איך קוראים את זה",
    scene: {
      placements: [
        at("self", 0.5, 0.72, 0),
        at("mother", 0.3, 0.36, 165),
        at("father", 0.7, 0.36, 195),
      ],
      alt: "שולחן. אמא ואבא עומדים זה ליד זה ומסתכלים אל הדמות שלך, שעומדת מולם.",
    },
  },
] as const satisfies readonly {
  title: string;
  text: string;
  next: string;
  scene: Scene;
}[];

export const SIGNS_TITLE = "שלושה דברים לשים לב אליהם";

export const SIGNS = [
  {
    id: "distance",
    title: "מרחק",
    text: "מי קרוב ומי רחוק. דמות שהנחת בקצה מראה כמה רחוקה היא מרגישה לך.",
    scene: {
      placements: [
        at("self", 0.44, 0.72, 0),
        at("mother", 0.2, 0.5, 120),
        at("father", 0.82, 0.2, 60),
      ],
      alt: "שולחן. אמא עומדת קרוב אליך, ואבא עומד רחוק, בפינה.",
    },
  },
  {
    id: "gaze",
    title: "כיוון מבט",
    text: "לכל דמות יש חץ. שניים יכולים לעמוד צמודים ולהסתכל לצדדים שונים.",
    scene: {
      placements: [
        at("self", 0.5, 0.74, 0),
        at("mother", 0.36, 0.36, 270),
        at("father", 0.64, 0.36, 90),
      ],
      alt: "שולחן. אמא ואבא עומדים זה ליד זה, וכל אחד מהם מסתכל לצד אחר.",
    },
  },
  {
    id: "between",
    title: "מי באמצע",
    text: "לפעמים מישהו עומד בין שניים. שואלים מה הוא עושה שם.",
    scene: {
      placements: [
        at("mother", 0.18, 0.44, 90),
        at("self", 0.5, 0.44, 0),
        at("father", 0.82, 0.44, 270),
      ],
      alt: "שולחן. אמא ואבא מסתכלים זה אל זה, והדמות שלך עומדת ביניהם.",
    },
  },
] as const satisfies readonly {
  id: string;
  title: string;
  text: string;
  scene: Scene;
}[];

export const DISCLAIMER =
  "התמונה על השולחן היא התמונה שלך. היא לא מידע על בני המשפחה, והכלי הזה הוא לא טיפול.";
