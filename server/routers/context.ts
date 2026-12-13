// Router Dependency Injection Context
// Centralizes all external dependencies consumed by routers.
// Pass this into each router factory so no router imports db/external modules directly.

import type * as db from "../db";
import type { ArticleEmailPayload } from "../newsletterEmail";
import type { IchingAiContext, QuestionRefineResult } from "../ichingAi";
import type { TarotAiContext, TarotFollowUpContext } from "../tarotAi";
import type { SpreadChoice } from "@shared/tarot";
import type { InterpretationRequest } from "@shared/constellation";

export interface RouterDeps {
  db: typeof db;
  sendArticleNewsletter: (article: ArticleEmailPayload) => Promise<{ sent: number; failed: number }>;
  generateIchingInterpretation: (c: IchingAiContext) => Promise<string>;
  ichingAiMonthlyLimit: number;
  /** בודק שאלה לפני ההטלה ומציע ניסוחים חלופיים (fail-open, לעולם לא זורק). */
  evaluateIchingQuestion: (question: string) => Promise<QuestionRefineResult>;
  /** תקרת קריאות שכלול-שאלה לכל IP בשעה. */
  refineRatePerHour: number;
  generateTarotInterpretation: (c: TarotAiContext) => Promise<string>;
  /** מכסת פירושי טארוט חודשית — נפרדת ממכסת האי-צ'ינג. */
  tarotAiMonthlyLimit: number;
  /** ה-AI בוחר פריסה לשאלה לפני השליפה (fail-open ל-three, לעולם לא זורק). */
  chooseTarotSpread: (question: string) => Promise<SpreadChoice>;
  /** תקרת קריאות בחירת-פריסה לכל משתמש בשעה. */
  spreadRatePerHour: number;
  /** תשובה לשאלת המשך — קלף מבהיר מול הקריאה הקיימת. */
  generateTarotFollowUp: (c: TarotFollowUpContext) => Promise<string>;
  /** תקרת שאלות המשך לכל משתמש בשעה (מעבר לתקרה לכל קריאה). */
  followUpRatePerHour: number;
  /** הסוד לחתימת אסימון הקריאה (JWT_SECRET). */
  readingTokenSecret: string;
  generateConstellationInterpretation: (r: InterpretationRequest) => Promise<string>;
  /** מכסת הפירושים החודשית של "השדה" — נפרדת מהטארוט ומהאי-צ'ינג. */
  constellationAiMonthlyLimit: number;
  /** false = הכלי "השדה" מוסתר: כל נהלי constellation.* נדחים (CONSTELLATION_VISIBLE). */
  constellationVisible: boolean;
}