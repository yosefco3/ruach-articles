import { vi } from "vitest";
import { createAppRouter } from "../routers/index";
import type { RouterDeps } from "../routers/context";
import type { TrpcContext } from "../_core/context";
import type { AuthUser } from "../_core/auth/types";

/** A user with the REAL AuthUser shape (incl. dbId). Override any field. */
export function makeUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: "openid-1",
    dbId: 1,
    email: "user@example.com",
    name: "Test User",
    avatar: "",
    role: "user",
    ...overrides,
  };
}

function ctxWith(user: AuthUser | null): TrpcContext {
  const res = { clearCookie: () => {}, cookie: () => {} };
  const req = {
    protocol: "https",
    ip: "test-ip",
    headers: {},
    logout: (cb: (err?: unknown) => void) => cb(),
    session: { destroy: (cb: (err?: unknown) => void) => cb() },
  };
  return { user, req: req as unknown as TrpcContext["req"], res: res as unknown as TrpcContext["res"] };
}

export const publicCtx = () => ctxWith(null);
export const userCtx = (o: Partial<AuthUser> = {}) => ctxWith(makeUser({ role: "user", ...o }));
export const adminCtx = (o: Partial<AuthUser> = {}) => ctxWith(makeUser({ role: "admin", dbId: 99, ...o }));

/**
 * A linked teacher (site-pivot-books): a plain user whose dbId (7 by default) has a
 * teachers row — makeDeps seeds getTeacherByUserId accordingly unless overridden.
 */
export const TEACHER_USER_DB_ID = 7;
export const writerCtx = (o: Partial<AuthUser> = {}) =>
  ctxWith(makeUser({ role: "user", dbId: TEACHER_USER_DB_ID, ...o }));

/**
 * Build RouterDeps where every db method is a vi.fn(). A Proxy lazily creates a
 * vi.fn() for any method a router touches, so tests never need the full method list —
 * they pass overrides only for the methods whose return value matters.
 */
/** Non-db deps that some routers consume. Tests override only what they assert on. */
export interface ExtraDeps {
  generateIchingInterpretation?: (...args: unknown[]) => unknown;
  ichingAiMonthlyLimit?: number;
  evaluateIchingQuestion?: (...args: unknown[]) => unknown;
  refineRatePerHour?: number;
  generateTarotInterpretation?: (...args: unknown[]) => unknown;
  tarotAiMonthlyLimit?: number;
  chooseTarotSpread?: (...args: unknown[]) => unknown;
  spreadRatePerHour?: number;
  generateTarotFollowUp?: (...args: unknown[]) => unknown;
  followUpRatePerHour?: number;
  readingTokenSecret?: string;
  generateConstellationInterpretation?: (...args: unknown[]) => unknown;
  constellationAiMonthlyLimit?: number;
  constellationVisible?: boolean;
}

export function makeDeps(dbOverrides: Record<string, unknown> = {}, extra: ExtraDeps = {}) {
  // Wrap each override implementation in a vi.fn() so tests can assert call counts/args.
  const seeded: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(dbOverrides)) {
    seeded[key] = typeof value === "function" ? vi.fn(value as (...args: unknown[]) => unknown) : value;
  }
  // ברירת מחדל לאי-צ'ינג: AI דלוק, כך שטסטי interpret/refine רואים פיצר פעיל אלא אם
  // הם דורסים את getIchingIntro במפורש (למשל כדי לבדוק את מצב הכיבוי).
  if (!("getIchingIntro" in seeded)) {
    seeded.getIchingIntro = vi.fn(async () => ({ aiEnabled: true }));
  }
  // אותה ברירת מחדל לטארוט — AI דלוק אלא אם הטסט דורס את getTarotIntro.
  if (!("getTarotIntro" in seeded)) {
    seeded.getTarotIntro = vi.fn(async () => ({ aiEnabled: true }));
  }
  // מורה מקושר ברירת-מחדל: המשתמש עם dbId=7 (writerCtx) הוא מורה; כל אחד אחר — לא.
  if (!("getTeacherByUserId" in seeded)) {
    seeded.getTeacherByUserId = vi.fn(async (userId: number) =>
      userId === TEACHER_USER_DB_ID ? { id: 1, userId, slug: "writer", name: "כותב", visible: true } : undefined,
    );
  }
  const db = new Proxy(seeded, {
    get(target, prop: string) {
      if (!(prop in target)) (target as Record<string, unknown>)[prop] = vi.fn();
      return (target as Record<string, unknown>)[prop];
    },
  });
  const sendArticleNewsletter = vi.fn().mockResolvedValue({ sent: 0, failed: 0 });
  const generateIchingInterpretation = vi.fn(
    extra.generateIchingInterpretation ?? (async () => "פירוש לדוגמה"),
  );
  const evaluateIchingQuestion = vi.fn(
    extra.evaluateIchingQuestion ?? (async () => ({ problematic: false, suggestions: [] })),
  );
  const generateTarotInterpretation = vi.fn(
    extra.generateTarotInterpretation ?? (async () => "פירוש טארוט לדוגמה"),
  );
  const chooseTarotSpread = vi.fn(
    extra.chooseTarotSpread ?? (async () => ({ kind: "three", options: [] })),
  );
  const generateTarotFollowUp = vi.fn(
    extra.generateTarotFollowUp ?? (async () => "תשובת המשך לדוגמה"),
  );
  const generateConstellationInterpretation = vi.fn(
    extra.generateConstellationInterpretation ?? (async () => "פירוש שולחן לדוגמה"),
  );
  const deps = {
    db,
    sendArticleNewsletter,
    generateIchingInterpretation,
    ichingAiMonthlyLimit: extra.ichingAiMonthlyLimit ?? 5,
    evaluateIchingQuestion,
    refineRatePerHour: extra.refineRatePerHour ?? 30,
    generateTarotInterpretation,
    tarotAiMonthlyLimit: extra.tarotAiMonthlyLimit ?? 5,
    chooseTarotSpread,
    spreadRatePerHour: extra.spreadRatePerHour ?? 30,
    generateTarotFollowUp,
    followUpRatePerHour: extra.followUpRatePerHour ?? 10,
    readingTokenSecret: extra.readingTokenSecret ?? "test-reading-token-secret",
    generateConstellationInterpretation,
    constellationAiMonthlyLimit: extra.constellationAiMonthlyLimit ?? 5,
    constellationVisible: extra.constellationVisible ?? true,
  } as unknown as RouterDeps;
  return {
    deps,
    db: db as Record<string, ReturnType<typeof vi.fn>>,
    sendArticleNewsletter,
    generateIchingInterpretation,
    evaluateIchingQuestion,
    generateTarotInterpretation,
    chooseTarotSpread,
    generateTarotFollowUp,
    generateConstellationInterpretation,
  };
}

/** A tRPC caller for a given context + db overrides, plus the spies to assert on. */
export function makeCaller(
  ctx: TrpcContext,
  dbOverrides: Record<string, unknown> = {},
  extra: ExtraDeps = {},
) {
  const {
    deps,
    db,
    sendArticleNewsletter,
    generateIchingInterpretation,
    evaluateIchingQuestion,
    generateTarotInterpretation,
    chooseTarotSpread,
    generateTarotFollowUp,
    generateConstellationInterpretation,
  } = makeDeps(dbOverrides, extra);
  const caller = createAppRouter(deps).createCaller(ctx);
  return {
    caller,
    db,
    sendArticleNewsletter,
    generateIchingInterpretation,
    evaluateIchingQuestion,
    generateTarotInterpretation,
    chooseTarotSpread,
    generateTarotFollowUp,
    generateConstellationInterpretation,
  };
}
