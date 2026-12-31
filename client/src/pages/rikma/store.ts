/**
 * האחסון של "ריקמת הרוח": IndexedDB במכשיר של המשתמש, דרך Dexie, במסד נפרד ("rikma").
 * שום דבר מהסשן לא נשלח לשרת. נפתח רק בדפדפן ורק כשקוראים לו, ולכן אפשר לייבא את הקובץ גם ב-SSR.
 */
import Dexie, { type EntityTable } from "dexie";
import type { RikmaSession } from "@shared/rikma/types";

type Db = Dexie & { sessions: EntityTable<RikmaSession, "id"> };

let db: Db | undefined;
function open(): Db {
  if (!db) {
    db = new Dexie("rikma") as Db;
    db.version(1).stores({ sessions: "id, updatedAt, parentId" });
  }
  return db;
}

/** הסשן האחרון שעודכן. */
export async function findCurrentSession(): Promise<RikmaSession | undefined> {
  const recent = await open().sessions.orderBy("updatedAt").reverse().toArray();
  return recent[0];
}

export async function getSession(
  id: string
): Promise<RikmaSession | undefined> {
  return open().sessions.get(id);
}

export async function saveSession(session: RikmaSession) {
  await open().sessions.put(session);
}

export async function deleteAllSessions() {
  await open().sessions.clear();
}
