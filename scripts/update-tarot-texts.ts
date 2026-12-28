/**
 * update-tarot-texts — מעלה למסד הנתונים שינויים בטקסטי הקלפים שנעשו ב-scripts/data/tarot-seed.json.
 *
 * seed:tarot ממלא רק שדות ריקים, ולכן שינוי בקובץ הזרע אינו מגיע למסד קיים. הסקריפט הזה
 * משווה שלוש גרסאות לכל קלף: הבסיס (קובץ הזרע שלפני השינוי), החדש (קובץ הזרע הנוכחי) והחי (המסד).
 * קלף מתעדכן רק כשהטקסט החי זהה לבסיס, כך שעריכה שנעשתה בדף הניהול לא נדרסת.
 *
 * ריצה יבשה (ברירת המחדל, קריאה בלבד):
 *   railway run -- pnpm update:tarot-texts --base <old-seed.json>
 * כתיבה, אחרי גיבוי של כל השורות לקובץ:
 *   railway run -- pnpm update:tarot-texts --base <old-seed.json> --backup <backup.json> --apply
 *
 * הסקריפט אינו מדפיס את מחרוזת החיבור.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import mysql from "mysql2/promise";

export interface SeedCard {
  id: string;
  summary: string;
  interpretationHtml?: string;
}
export interface LiveRow {
  cardId: string;
  summary: string;
  interpretation: string;
}
export interface PlannedUpdate {
  cardId: string;
  summary: string;
  interpretation: string;
}
export interface Plan {
  updates: PlannedUpdate[];
  /** הטקסט החי כבר זהה לחדש */
  already: string[];
  /** הטקסט החי שונה מהבסיס ומהחדש: נערך בדף הניהול, לא נוגעים */
  edited: string[];
  /** אין שורה במסד לקלף הזה */
  missing: string[];
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SEED_PATH = path.join(HERE, "data", "tarot-seed.json");

function readCards(file: string): SeedCard[] {
  const data = JSON.parse(readFileSync(file, "utf-8")) as { cards: SeedCard[] };
  if (!Array.isArray(data.cards) || data.cards.length !== 78) {
    throw new Error(`${file}: expected 78 cards`);
  }
  return data.cards;
}

/** אילו קלפים לעדכן, לפי הבסיס, החדש והחי. פונקציה טהורה. */
export function planUpdates(base: SeedCard[], next: SeedCard[], live: LiveRow[]): Plan {
  const baseById = new Map(base.map((c) => [c.id, c]));
  const liveById = new Map(live.map((r) => [r.cardId, r]));
  const plan: Plan = { updates: [], already: [], edited: [], missing: [] };
  for (const n of next) {
    const b = baseById.get(n.id);
    if (!b) throw new Error(`card ${n.id} is not in the base file`);
    const nextInterp = n.interpretationHtml ?? "";
    const baseInterp = b.interpretationHtml ?? "";
    if (n.summary === b.summary && nextInterp === baseInterp) continue; // לא השתנה בקובץ
    const row = liveById.get(n.id);
    if (!row) {
      plan.missing.push(n.id);
    } else if (row.summary === n.summary && row.interpretation === nextInterp) {
      plan.already.push(n.id);
    } else if (row.summary === b.summary && row.interpretation === baseInterp) {
      plan.updates.push({ cardId: n.id, summary: n.summary, interpretation: nextInterp });
    } else {
      plan.edited.push(n.id);
    }
  }
  return plan;
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const baseFile = arg("--base");
  const backupFile = arg("--backup");
  const apply = process.argv.includes("--apply");
  if (!baseFile) throw new Error("usage: update:tarot-texts --base <old-seed.json> [--backup <file> --apply]");
  if (apply && !backupFile) throw new Error("--apply requires --backup <file>");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");

  const base = readCards(baseFile);
  const next = readCards(SEED_PATH);
  const host = new URL(process.env.DATABASE_URL).hostname;
  const local = host === "localhost" || host === "127.0.0.1";
  console.log(`database: ${local ? "local" : "remote"}; mode: ${apply ? "APPLY" : "dry run"}`);

  const conn = await mysql.createConnection(process.env.DATABASE_URL);
  try {
    const [rows] = await conn.query("SELECT cardId, name, summary, interpretation, updatedAt FROM tarotCardText");
    const live = rows as (LiveRow & { name: string; updatedAt: Date })[];
    const plan = planUpdates(base, next, live);
    console.log(
      `rows: ${live.length}; to update: ${plan.updates.length}; already current: ${plan.already.length}; ` +
        `edited on the live site (left alone): ${plan.edited.length}; missing: ${plan.missing.length}`,
    );
    if (plan.updates.length) console.log("update: " + plan.updates.map((u) => u.cardId).join(", "));
    if (plan.edited.length) console.log("left alone: " + plan.edited.join(", "));
    if (plan.missing.length) console.log("missing: " + plan.missing.join(", "));
    if (!apply) return;

    writeFileSync(backupFile!, JSON.stringify(live, null, 2), { flag: "wx" });
    console.log(`backup: ${live.length} rows written`);

    await conn.beginTransaction();
    try {
      let n = 0;
      for (const u of plan.updates) {
        const [res] = await conn.execute(
          "UPDATE tarotCardText SET summary = ?, interpretation = ? WHERE cardId = ?",
          [u.summary, u.interpretation, u.cardId],
        );
        n += (res as { affectedRows: number }).affectedRows;
      }
      if (n !== plan.updates.length) throw new Error(`expected ${plan.updates.length} rows, touched ${n}`);
      await conn.commit();
      console.log(`applied: ${n} card(s) updated`);
    } catch (err) {
      await conn.rollback();
      throw err;
    }
  } finally {
    await conn.end();
  }
}

// הרצה ישירה בלבד (לא בזמן import מטסטים)
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((err) => {
    console.error(err.message ?? err);
    process.exit(1);
  });
}
