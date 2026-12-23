import { z } from "zod";
import { TRPCError } from "@trpc/server";
import {
  MAX_SENT_FIGURES,
  MAX_SENT_INTENTION,
  MAX_SENT_NOTE,
  getCard,
  getSpread,
  type CardGroup,
} from "@shared/constellation";
import { router, protectedProcedure } from "../_core/trpc";
import { getJob, startJob } from "../_core/jobs";
import type { RouterDeps } from "./context";

const cardOf = (group: CardGroup) =>
  z
    .string()
    .max(64)
    .refine(id => getCard(id)?.group === group, "UNKNOWN_CARD");

// strict: שם, הערה או כוונה שנשלחו בטעות נדחים ולא נבלעים בשקט.
// ההערה והכוונה הן היום שדות מוכרים; השם האישי וכל שדה לא מוכר עדיין נדחים
const figureSchema = z
  .object({
    n: z
      .number()
      .int()
      .min(1)
      .max(2 * MAX_SENT_FIGURES),
    cardId: cardOf("figure"),
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    rotation: z.number().min(0).max(360),
    movementCardId: cardOf("movement").optional(),
    note: z.string().max(MAX_SENT_NOTE).optional(),
  })
  .strict();

const sizeSchema = z
  .object({
    width: z.number().int().min(100).max(10_000),
    height: z.number().int().min(100).max(10_000),
  })
  .strict();

const requestSchema = z
  .object({
    spreadId: z
      .string()
      .max(64)
      .refine(id => !!getSpread(id), "UNKNOWN_SPREAD"),
    sizeBefore: sizeSchema,
    sizeAfter: sizeSchema,
    before: z.array(figureSchema).min(1).max(MAX_SENT_FIGURES),
    after: z.array(figureSchema).min(1).max(MAX_SENT_FIGURES),
    intention: z.string().max(MAX_SENT_INTENTION).optional(),
    sentences: z
      .array(
        z
          .object({
            cardId: cardOf("sentence"),
            to: z
              .number()
              .int()
              .min(1)
              .max(2 * MAX_SENT_FIGURES)
              .optional(),
          })
          .strict()
      )
      .max(MAX_SENT_FIGURES)
      .optional(),
    feeling: z
      .object({
        before: z.number().int().min(1).max(10).nullable(),
        after: z.number().int().min(1).max(10).nullable(),
      })
      .strict()
      .optional(),
    resourceCardId: cardOf("resource").optional(),
  })
  .strict();

// פירוש אחד בכל פעם למשתמש: כמה בקשות יחד היו עוברות את בדיקת המכסה לפני שאחת מהן נספרה
const running = new Set<number>();

type InterpretJobResult = { interpretation: string; remaining: number | null };

/** הפירוש של "השדה". הסשן עצמו נשאר בדפדפן; לכאן מגיעים הקלפים, המקומות ומה שהאדם כתב בסשן (בלי שמות אישיים), ושום דבר מהם לא נשמר במאגר ולא נרשם ביומן. */
export const createConstellationRouter = (deps: RouterDeps) => {
  // כשהכלי מוסתר שום נוהל לא רץ: הפירוש עולה כסף ואפשר לקרוא לו גם בלי הממשק
  const visibleProcedure = protectedProcedure.use(({ next }) => {
    if (!deps.constellationVisible) throw new TRPCError({ code: "NOT_FOUND" });
    return next();
  });
  return router({
    myUsage: visibleProcedure.query(async ({ ctx }) => {
      const limit = deps.constellationAiMonthlyLimit;
      if (ctx.user.role === "admin") return { limit, remaining: null };
      const used = await deps.db.getConstellationMonthlyUsage(ctx.user.dbId);
      return { limit, remaining: Math.max(0, limit - used) };
    }),

    interpret: visibleProcedure
      .input(requestSchema)
      .mutation(async ({ ctx, input }) => {
        const userId = ctx.user.dbId;
        const counted = ctx.user.role !== "admin";
        const limit = deps.constellationAiMonthlyLimit;
        if (running.has(userId))
          throw new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message: "ALREADY_RUNNING",
          });
        running.add(userId);
        try {
          if (
            counted &&
            (await deps.db.getConstellationMonthlyUsage(userId)) >= limit
          )
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "QUOTA_EXCEEDED",
            });
        } catch (err) {
          running.delete(userId);
          throw err;
        }
        const t0 = Date.now();
        const run = async (): Promise<InterpretJobResult> => {
          let interpretation: string;
          try {
            interpretation =
              await deps.generateConstellationInterpretation(input);
          } catch (err) {
            console.error(
              `[constellation] interpret failed after ${Date.now() - t0}ms:`,
              // רק שם השגיאה: הודעה של הספק עלולה לצטט את מה שהאדם כתב
              err instanceof Error ? err.name : "error"
            );
            // גם ההודעה שנשמרת בעבודה וחוזרת ללקוח היא כללית, מאותה סיבה
            throw new Error("INTERPRET_FAILED");
          }
          console.log(
            `[constellation] interpret ok (${input.after.length} figures) in ${Date.now() - t0}ms`
          );
          // נספר רק פירוש שהצליח
          const used = counted
            ? await deps.db.incrementConstellationMonthlyUsage(userId)
            : 0;
          return {
            interpretation,
            remaining: counted ? Math.max(0, limit - used) : null,
          };
        };
        const jobId = startJob(userId, () =>
          run().finally(() => running.delete(userId))
        );
        return { jobId };
      }),

    interpretResult: visibleProcedure
      .input(z.object({ jobId: z.string().uuid() }))
      .query(({ ctx, input }) => {
        const job = getJob<InterpretJobResult>(input.jobId, ctx.user.dbId);
        if (!job)
          throw new TRPCError({ code: "NOT_FOUND", message: "JOB_NOT_FOUND" });
        return job;
      }),
  });
};
