/**
 * האחסון של "השדה": IndexedDB במכשיר של המשתמש, דרך Dexie. מכאן יוצא משהו לשרת רק בבקשת פירוש (interpretation.ts).
 * נפתח רק בדפדפן ורק כשקוראים לו, ולכן אפשר לייבא את הקובץ גם ב-SSR.
 */
import Dexie, { type EntityTable } from "dexie";
import {
  getSpread,
  upgradeSession,
  type ConstellationSession,
} from "@shared/constellation";

type Db = Dexie & { sessions: EntityTable<ConstellationSession, "id"> };

let db: Db | undefined;
function open(): Db {
  if (!db) {
    db = new Dexie("constellation") as Db;
    db.version(1).stores({ sessions: "id, updatedAt, step" });
  }
  return db;
}

/** הסשן האחרון שלא הסתיים. */
export async function findOpenSession(): Promise<
  ConstellationSession | undefined
> {
  const recent = await open().sessions.orderBy("updatedAt").reverse().toArray();
  const found = recent.find(s => s.step !== "saved" && getSpread(s.spreadId));
  return found && upgradeSession(found);
}

/** הסשן האחרון שהסתיים. */
export async function findFinishedSession(): Promise<
  ConstellationSession | undefined
> {
  const recent = await open().sessions.orderBy("updatedAt").reverse().toArray();
  const found = recent.find(s => s.step === "saved" && getSpread(s.spreadId));
  return found && upgradeSession(found);
}

export async function saveSession(session: ConstellationSession) {
  await open().sessions.put(session);
}

export async function deleteSession(id: string) {
  await open().sessions.delete(id);
}
