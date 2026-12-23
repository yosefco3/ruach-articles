import { useEffect, useRef, useState } from "react";
import { useLocation, useSearch } from "wouter";
import {
  canGoBack,
  canGoNext,
  getSpread,
  goBack,
  goNext,
  type ConstellationSession as Session,
} from "@shared/constellation";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { ConstellationShell } from "./constellation/ConstellationShell";
import { FINISHED_PATH } from "./constellation/InterpretationPanel";
import {
  GuideStrip,
  SessionGuide,
  useWideScreen,
} from "./constellation/SessionGuide";
import { StepHeader, StepNav, Why } from "./constellation/SessionParts";
import { guideScreen } from "./constellation/guide";
import {
  ClosingStep,
  IntentionStep,
  ObservingStep,
  SavedStep,
} from "./constellation/SessionSteps";
import { TableWorkspace } from "./constellation/TableWorkspace";
import { spreadFromSearch } from "./constellation/model";
import { PLACING_LINE, STEP_TITLES } from "./constellation/sessionText";
import { useConstellationSession } from "./constellation/useConstellationSession";

const HOLD_MS = 300; // לחיצה קצרה משאירה את "איך היה?" פתוח, ולחיצה ארוכה סוגרת בעזיבה

function nextLabel({ step, page, table, sentences }: Session): string {
  switch (step) {
    case "intention":
      return "לשולחן";
    case "placing":
      return "סיימתי להניח";
    case "observing":
      if (page === 0) return "לקלפים";
      return page < table.placed.length ? "הדמות הבאה" : "לתיקון";
    case "adjusting":
      return "לסגירה";
    case "closing":
      if (page === 0) {
        const last = sentences.at(-1);
        return last && !last.said ? "אמרתי" : "הלאה";
      }
      return page === 1 ? "הלאה" : "לשמירה";
    case "saved":
      return "סיום";
  }
}

/** סשן שלם, שלב אחרי שלב. נשמר במכשיר בכל שינוי, וממשיך מאותה נקודה אחרי סגירה. */
export default function ConstellationSession() {
  useDocumentTitle("סשן | השדה");
  const [, navigate] = useLocation();
  const search = useSearch();
  const asked = spreadFromSearch(search);
  const finished = new URLSearchParams(search).has("done");
  const { session, found, unsaved, update, resume, startOver } =
    useConstellationSession(asked);
  const [showFirst, setShowFirst] = useState(false);
  const wide = useWideScreen();

  useEffect(() => {
    if (session?.step === "saved" && !finished)
      navigate(FINISHED_PATH, { replace: true });
  }, [session?.step, finished, navigate]);

  // מעבר עמוד מחליף את התוכן: מתחילים מלמעלה, והפוקוס עובר לכותרת החדשה
  const page = useRef<HTMLDivElement>(null);
  const place = session && `${session.step}-${session.page}`;
  const shownPlace = useRef<string | null>(null);
  useEffect(() => {
    if (shownPlace.current !== null && place !== shownPlace.current)
      page.current?.querySelector("h1")?.focus({ preventScroll: true });
    shownPlace.current = place;
  }, [place]);

  if (found) {
    const { step, spreadId } = found;
    return (
      <ConstellationShell>
        <div className="cst-full cst-resume">
          <h1>הסשן שלך מחכה</h1>
          <p>
            {getSpread(spreadId)?.title}, שלב {STEP_TITLES[step]}. הכול נמצא
            איפה שהשארת אותו.
          </p>
          <button type="button" className="cst-go" onClick={resume}>
            להמשיך
          </button>
          <button type="button" className="cst-quiet" onClick={startOver}>
            למחוק אותו ולהתחיל חדש
          </button>
        </div>
      </ConstellationShell>
    );
  }
  if (!session)
    return (
      <ConstellationShell>
        <div className="cst-full cst-resume">
          <h1 className="sr-only">סשן</h1>
          <p className="cst-note">השולחן נפתח</p>
        </div>
      </ConstellationShell>
    );

  const { step } = session;
  const spread = getSpread(session.spreadId) ?? asked;
  const props = { session, spread, update };
  const next = () => {
    setShowFirst(false);
    if (step === "saved") navigate("/constellation");
    else update(s => goNext(s));
  };
  const back = () => {
    setShowFirst(false);
    update(s => goBack(s));
  };
  const onTable = step === "placing" || step === "adjusting";
  const strip = !wide && <GuideStrip session={session} spread={spread} />;

  return (
    <ConstellationShell>
      <div className="cst-full cst-guided">
        {wide && (
          <SessionGuide
            key={guideScreen(session)}
            session={session}
            spread={spread}
          />
        )}
        {onTable ? (
          <>
            <h1 className="sr-only">{STEP_TITLES[step]}</h1>
            <TableWorkspace
              key={step}
              table={
                showFirst
                  ? { placed: session.initialLayout, waiting: [] }
                  : session.table
              }
              frozen={showFirst}
              update={change =>
                update(s => {
                  const table = change(s.table);
                  return table === s.table ? s : { ...s, table };
                })
              }
              onSize={size =>
                update(s => {
                  const key =
                    s.step === "placing" ? "tableSize" : "adjustedSize";
                  return !size.width ||
                    !size.height ||
                    (s[key]?.width === size.width &&
                      s[key]?.height === size.height)
                    ? s
                    : { ...s, [key]: size };
                })
              }
              spread={spread}
              guide={step === "placing" ? spread.guidance.placing : ""}
              guideLead={step === "placing" ? PLACING_LINE : undefined}
              idleBar={<StepHeader step={step} />}
              lead={
                <>
                  {strip}
                  {step === "adjusting" && (
                    <div
                      className="cst-lead"
                      data-first={showFirst || undefined}
                    >
                      <p>
                        {showFirst
                          ? "כך זה היה בהתחלה."
                          : spread.guidance.adjusting}
                      </p>
                      <Why step="adjusting" floating />
                    </div>
                  )}
                </>
              }
            />
          </>
        ) : (
          <>
            <div className="cst-bar">
              <StepHeader step={step} />
            </div>
            {strip}
            <div className="cst-page" key={place} ref={page}>
              <div>
                {step === "intention" && <IntentionStep {...props} />}
                {step === "observing" && <ObservingStep {...props} />}
                {step === "closing" && <ClosingStep {...props} />}
                {step === "saved" && <SavedStep {...props} unsaved={unsaved} />}
              </div>
            </div>
          </>
        )}
        {unsaved && (
          <p className="cst-unsaved" role="status">
            הדפדפן הזה לא מאפשר שמירה. הסשן יימחק כשתסגור את העמוד.
          </p>
        )}
        <StepNav
          next={nextLabel(session)}
          onNext={next}
          onBack={canGoBack(session) ? back : undefined}
          disabled={step !== "saved" && !canGoNext(session)}
        >
          {step === "placing" && <Why step="placing" floating />}
          {step === "adjusting" && (
            <FirstLayoutButton shown={showFirst} onShow={setShowFirst} />
          )}
        </StepNav>
      </div>
    </ConstellationShell>
  );
}

/** "איך היה?": מחזיקים כדי לראות את ההצבה הראשונה, או לוחצים פעם אחת כדי להשאיר אותה. */
function FirstLayoutButton({
  shown,
  onShow,
}: {
  shown: boolean;
  onShow: (shown: boolean) => void;
}) {
  const press = useRef<{ at: number; wasShown: boolean } | null>(null);
  const release = () => {
    const p = press.current;
    press.current = null;
    if (p && (p.wasShown || Date.now() - p.at > HOLD_MS)) onShow(false);
  };
  return (
    <button
      type="button"
      className="cst-hold"
      aria-pressed={shown}
      onPointerDown={e => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        press.current = { at: Date.now(), wasShown: shown };
        onShow(true);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onContextMenu={e => e.preventDefault()}
      onClick={e => {
        if (e.detail === 0) onShow(!shown); // מקלדת או קורא מסך
      }}
    >
      איך היה?
    </button>
  );
}
