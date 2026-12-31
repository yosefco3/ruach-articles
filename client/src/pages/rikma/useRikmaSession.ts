import { useCallback, useEffect, useRef, useState } from "react";
import { newRikmaSession } from "@shared/rikma/session";
import type { RikmaSession } from "@shared/rikma/types";
import { deleteAllSessions, findCurrentSession, saveSession } from "./store";

type Change = (session: RikmaSession) => RikmaSession;

const newId = () => crypto.randomUUID();

/**
 * הסשן הפתוח והשמירה שלו במכשיר. נטען רק בדפדפן (כדי שה-SSR ייצא זהה),
 * וכל שינוי נשמר מיד כי טלפון סוגר לשונית בלי להודיע.
 */
export function useRikmaSession() {
  const [session, setSession] = useState<RikmaSession | null>(null);
  const [ready, setReady] = useState(false);
  const stored = useRef<RikmaSession | null>(null); // מה שכבר נמצא במכשיר

  useEffect(() => {
    if (typeof window === "undefined") return;
    let live = true;
    findCurrentSession()
      .then(found => {
        if (!live) return;
        if (found) {
          stored.current = found;
          setSession(found);
        }
        setReady(true);
      })
      .catch(() => {
        if (live) setReady(true);
      });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!session || session === stored.current) return;
    stored.current = session;
    void saveSession(session).catch(() => {});
  }, [session]);

  const change = useCallback((fn: Change) => {
    setSession(s => {
      if (!s) return s;
      const next = fn(s);
      return next === s ? s : next;
    });
  }, []);

  const replace = useCallback((next: RikmaSession) => {
    stored.current = next;
    setSession(next);
    void saveSession(next).catch(() => {});
  }, []);

  const start = useCallback(async () => {
    const next = newRikmaSession(newId(), Date.now());
    stored.current = next;
    setSession(next);
    await saveSession(next);
    return next;
  }, []);

  const reset = useCallback(async () => {
    await deleteAllSessions();
    stored.current = null;
    setSession(null);
  }, []);

  return { session, ready, change, replace, start, reset };
}
