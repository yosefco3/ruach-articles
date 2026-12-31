/**
 * הכלי "ריקמת הרוח" נראה רק בפיתוח המקומי. בבנייה לפרודקשן ובבדיקות: מוסתר (404).
 */
/** The new tool is visible only in local development. Production builds and tests: hidden (404). */
export function rikmaVisibleIn(env: {
  viteDev?: boolean;
  viteMode?: string;
  nodeEnv?: string;
}): boolean {
  if (env.viteMode === "test" || env.nodeEnv === "test") return false;
  return env.viteDev === true || env.nodeEnv === "development";
}
const viteEnv = (
  import.meta as unknown as { env?: { DEV?: boolean; MODE?: string } }
).env;
export const RIKMA_VISIBLE = rikmaVisibleIn({
  viteDev: viteEnv?.DEV,
  viteMode: viteEnv?.MODE,
  nodeEnv: typeof process !== "undefined" ? process.env.NODE_ENV : undefined,
});
export const RIKMA_PATHS = ["/rikma", "/rikma/session"] as const;
