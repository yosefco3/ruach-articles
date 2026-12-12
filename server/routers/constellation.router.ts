import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { getCard, getSpread, type CardGroup } from "@shared/constellation";
import { router, protectedProcedure } from "../_core/trpc";
import { getJob, startJob } from "../_core/jobs";
import type { RouterDeps } from "./context";

const cardOf = (group: CardGroup) =>
  z
    .string()
    .max(64)
    .refine(id => getCard(id)?.group === group, "UNKNOWN_CARD");

// strict: שם, הערה או כוונה שנשלחו בטעות נדחים ולא נבלעים בשקט
const figureSchema = z
  .object({
    n: z.number().int().min(1).max(99),
    cardId: cardOf("figure"),
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    rotation: z.number().min(0).max(360),
    movementCardId: cardOf("movement").optional(),
  })
  .strict();

const requestSchema = z
  .object({
    spreadId: z
      .string()
      .max(64)
      .refine(id => !!getSpread(id), "UNKNOWN_SPREAD"),
    size: z
      .object({
        width: z.number().int().min(100).max(10_000),
        height: z.number().int().min(100).max(10_000),
      })
      .strict(),
    before: z.array(figureSchema).min(1).max(40),
    after: z.array(figureSchema).min(1).max(40),
    sentenceCardId: cardOf("sentence").optional(),
    resourceCardId: cardOf("resource").optional(),
  })
  .strict();

type InterpretJobResult = { interpretation: string; remaining: number | null };

/** הפירוש של "השדה". הסשן עצמו נשאר בדפדפן; לכאן מגיעים רק קלפים ומקומות, ושום דבר מהם לא נשמר. */
export const createConstellationRouter = (deps: RouterDeps) =>
  router({
    myUsage: protectedProcedure.query(async ({ ctx }) => {
      const limit = deps.constellationAiMonthlyLimit;
      if (ctx.user.role === "admin") return { limit, remaining: null };
      const used = await deps.db.getConstellationMonthlyUsage(ctx.user.dbId);
      return { limit, remaining: Math.max(0, limit - used) };
    }),

    interpret: protectedProcedure
      .input(requestSchema)
      .mutation(async ({ ctx, input }) => {
        const userId = ctx.user.dbId;
        const counted = ctx.user.role !== "admin";
        const limit = deps.constellationAiMonthlyLimit;
        if (
          counted &&
          (await deps.db.getConstellationMonthlyUsage(userId)) >= limit
        ) {
          throw new TRPCError({ code: "FORBIDDEN", message: "QUOTA_EXCEEDED" });
        }
        const t0 = Date.now();
        const jobId = startJob(
          userId,
          async (): Promise<InterpretJobResult> => {
            let interpretation: string;
            try {
              interpretation =
                await deps.generateConstellationInterpretation(input);
            } catch (err) {
              console.error(
                `[constellation] interpret failed after ${Date.now() - t0}ms:`,
                err instanceof Error ? err.message : err
              );
              throw err;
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
          }
        );
        return { jobId };
      }),

    interpretResult: protectedProcedure
      .input(z.object({ jobId: z.string().uuid() }))
      .query(({ ctx, input }) => {
        const job = getJob<InterpretJobResult>(input.jobId, ctx.user.dbId);
        if (!job)
          throw new TRPCError({ code: "NOT_FOUND", message: "JOB_NOT_FOUND" });
        return job;
      }),
  });
