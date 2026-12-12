import { useEffect, useRef, useState } from "react";
import {
  hasContent,
  newSession,
  type ConstellationSession,
  type Spread,
} from "@shared/constellation";
import {
  deleteSession,
  findFinishedSession,
  findOpenSession,
  saveSession,
} from "./store";

type Change = (session: ConstellationSession) => ConstellationSession;

/**
 * הסשן הפתוח והשמירה שלו. `found` הוא סשן שלא הסתיים ומחכה להחלטה: להמשיך או להתחיל חדש.
 * כל שינוי נשמר מיד, כי טלפון סוגר לשונית בלי להודיע. `unsaved`: הדפדפן לא מאפשר שמירה.
 * עם `?done` בכתובת נפתח הסשן האחרון שהסתיים (ריענון של עמוד הסיום, או חזרה מהכניסה לחשבון).
 */
export function useConstellationSession(spread: Spread) {
  const [session, setSession] = useState<ConstellationSession | null>(null);
  const [found, setFound] = useState<ConstellationSession | null>(null);
  const [unsaved, setUnsaved] = useState(false);
  const stored = useRef<ConstellationSession | null>(null); // מה שכבר נמצא במכשיר
  const firstSpread = useRef(spread);
  firstSpread.current = spread;

  const start = () => setSession(newSession(firstSpread.current));

  useEffect(() => {
    let live = true;
    // ישר מהכתובת: ברינדור הראשון אחרי SSR ה-useSearch עדיין ריק
    const finished = new URLSearchParams(window.location.search).has("done");
    const load = async () => {
      const done = finished ? await findFinishedSession() : undefined;
      return { done, open: done ? undefined : await findOpenSession() };
    };
    load()
      .then(({ done, open }) => {
        if (!live) return;
        if (done) {
          stored.current = done;
          setSession(done);
        } else if (open) setFound(open);
        else start();
      })
      .catch(() => {
        if (!live) return;
        setUnsaved(true);
        start();
      });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!session || session === stored.current || !hasContent(session)) return;
    stored.current = session;
    saveSession(session).then(
      () => setUnsaved(false),
      () => setUnsaved(true)
    );
  }, [session]);

  return {
    session,
    found,
    unsaved,
    update: (change: Change) =>
      setSession(s => {
        if (!s) return s;
        const next = change(s);
        return next === s ? s : { ...next, updatedAt: Date.now() };
      }),
    resume: () => {
      stored.current = found;
      setSession(found);
      setFound(null);
    },
    /** סשן חדש במקום זה שנמצא: הישן נמחק. */
    startOver: () => {
      if (found) void deleteSession(found.id).catch(() => setUnsaved(true));
      setFound(null);
      start();
    },
  };
}
