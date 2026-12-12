import { useEffect, useRef, useState } from "react";
import {
  hasContent,
  newSession,
  type ConstellationSession,
  type Spread,
} from "@shared/constellation";
import { deleteSession, findOpenSession, saveSession } from "./store";

type Change = (session: ConstellationSession) => ConstellationSession;

/**
 * הסשן הפתוח והשמירה שלו. `found` הוא סשן שלא הסתיים ומחכה להחלטה: להמשיך או להתחיל חדש.
 * כל שינוי נשמר מיד, כי טלפון סוגר לשונית בלי להודיע. `unsaved`: הדפדפן לא מאפשר שמירה.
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
    findOpenSession()
      .then(open => {
        if (!live) return;
        if (open) setFound(open);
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
