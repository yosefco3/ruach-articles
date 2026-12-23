/** המדריך של הסשן: עמודה ליד התוכן במסך רחב, ובטלפון שורה אחת שנפתחת לחלון. */
import { useId, useState, useSyncExternalStore } from "react";
import {
  SESSION_STEPS,
  type ConstellationSession,
  type GuidedStep,
  type Spread,
} from "@shared/constellation";
import { Sheet } from "./Sheet";
import {
  currentItem,
  guideProgress,
  guideScreen,
  showsSpreadLine,
  whyStep,
} from "./guide";
import { GUIDES } from "./guideText";
import { PLACING_LINE, STEP_TITLES, WHY } from "./sessionText";

// אותו תנאי כמו ה-media query של .cst-guided ב-constellation.css
const WIDE = "(min-width: 900px) and (min-height: 600px)";

const subscribe = (change: () => void) => {
  const media = window.matchMedia(WIDE);
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
};

export const useWideScreen = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE).matches,
    () => false
  );

interface GuideProps {
  session: ConstellationSession;
  spread: Spread;
}

export function SessionGuide({
  session,
  spread,
  titleId,
}: GuideProps & { titleId?: string }) {
  const { step } = session;
  const screen = guideScreen(session);
  const guide = GUIDES[screen];
  const progress = guideProgress(session);
  const now = progress.length ? currentItem(progress, guide.todo.length) : -1;
  const here = showsSpreadLine(screen)
    ? spread.guidance[step as GuidedStep]
    : undefined;
  const whyOf = whyStep(screen);
  const why = whyOf && WHY[whyOf];
  return (
    <aside className="cst-guide" aria-label="מה עושים עכשיו">
      <p className="cst-kicker">
        {`שלב ${SESSION_STEPS.indexOf(step) + 1} מתוך ${SESSION_STEPS.length}`}
      </p>
      <h2 id={titleId}>{STEP_TITLES[step]}</h2>
      <p>{guide.lead}</p>
      {screen === "placing" && (
        <p className="cst-guide-strong">{PLACING_LINE}</p>
      )}
      {guide.todo.length > 0 && (
        <ol className="cst-todo">
          {guide.todo.map((item, i) => {
            const example =
              screen === "intention" && i === 1
                ? spread.intentionExample
                : item.example;
            return (
              <li
                key={item.text}
                data-done={progress[i] || undefined}
                data-now={(i === now && !progress[i]) || undefined}
              >
                {item.text}
                {example && (
                  <span className="cst-example">{`למשל: ${example}`}</span>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {guide.example && (
        <p className="cst-example">{`למשל: ${guide.example}`}</p>
      )}
      {guide.note && <p className="cst-tip">{`הערה: ${guide.note}`}</p>}
      {guide.noteExample && (
        <p className="cst-example">{`למשל: ${guide.noteExample}`}</p>
      )}
      {here && <p className="cst-tip">{`בפריסה הזאת: ${here}`}</p>}
      {why && <p className="cst-why">{why}</p>}
      <ol className="cst-six">
        {SESSION_STEPS.map(s => (
          <li key={s} aria-current={s === step ? "step" : undefined}>
            {STEP_TITLES[s]}
          </li>
        ))}
      </ol>
    </aside>
  );
}

export function GuideStrip({ session, spread }: GuideProps) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const guide = GUIDES[guideScreen(session)];
  // במסך שאין בו מה למדוד אין "צעד נוכחי", ולכן השורה היא הפתיח של המסך
  const progress = guideProgress(session);
  const at = currentItem(progress, guide.todo.length);
  const item = progress.length ? guide.todo[at] : undefined;
  return (
    <div className="cst-guide-strip">
      {item && <b aria-hidden="true">{at + 1}</b>}
      <p>{item?.text ?? guide.lead}</p>
      <button type="button" className="cst-link" onClick={() => setOpen(true)}>
        עוד
      </button>
      {open && (
        <Sheet labelledBy={titleId} onClose={() => setOpen(false)}>
          <div className="cst-sheet-body">
            <button
              type="button"
              className="cst-quiet"
              onClick={() => setOpen(false)}
            >
              סגירה
            </button>
            <SessionGuide session={session} spread={spread} titleId={titleId} />
          </div>
        </Sheet>
      )}
    </div>
  );
}
