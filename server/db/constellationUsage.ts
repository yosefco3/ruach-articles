import { and, eq, sql } from "drizzle-orm";
import { constellationAiUsage } from "../../drizzle/schema";
import { getDb } from "./connection";
import { currentMonthYear } from "./ichingUsage";

/** מונה השימושים של המשתמש לחודש הנתון (0 אם אין רשומה / אין DB). */
export async function getConstellationMonthlyUsage(
  userId: number,
  monthYear: string = currentMonthYear()
): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const rows = await db
    .select()
    .from(constellationAiUsage)
    .where(
      and(
        eq(constellationAiUsage.userId, userId),
        eq(constellationAiUsage.monthYear, monthYear)
      )
    )
    .limit(1);
  return rows[0]?.usageCount ?? 0;
}

/** increment אטומי דרך upsert (ON DUPLICATE KEY). מחזיר את המונה המעודכן. */
export async function incrementConstellationMonthlyUsage(
  userId: number,
  monthYear: string = currentMonthYear()
): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .insert(constellationAiUsage)
    .values({ userId, monthYear, usageCount: 1 })
    .onDuplicateKeyUpdate({
      set: { usageCount: sql`${constellationAiUsage.usageCount} + 1` },
    });
  return getConstellationMonthlyUsage(userId, monthYear);
}
