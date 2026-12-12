import { useRef, useState } from "react";
import { Link } from "wouter";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useFocusOnChange } from "@/hooks/useFocusOnChange";
import { ConstellationShell } from "./constellation/ConstellationShell";
import { DemoTable } from "./constellation/Table";
import {
  DISCLAIMER,
  INTRO_FIGURES,
  INTRO_STEPS,
  SIGNS,
  SIGNS_TITLE,
} from "./constellation/content";

const DECK_PATH = "/constellation/cards";
const SESSION_PATH = "/constellation/session";

/** הפתיחה של "השדה": שלושה מסכים מעל שולחן אחד, שהדמויות זזות עליו בזמן ההסבר. */
export default function ConstellationIntro() {
  useDocumentTitle("השדה | דרך הרוח");
  const [step, setStep] = useState(0);
  const [signIndex, setSignIndex] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useFocusOnChange(heading, step, root);

  const intro = step < INTRO_STEPS.length ? INTRO_STEPS[step] : null;
  const sign = SIGNS[signIndex];

  return (
    <ConstellationShell>
      <div className="cst-intro" ref={root}>
        <DemoTable
          figures={INTRO_FIGURES}
          scene={intro ? intro.scene : sign.scene}
        />
        <div className="cst-intro-text">
          <h1 ref={heading} tabIndex={-1}>
            {intro ? intro.title : SIGNS_TITLE}
          </h1>
          {intro ? (
            <p>{intro.text}</p>
          ) : (
            <>
              <div className="cst-signs" role="group" aria-label={SIGNS_TITLE}>
                {SIGNS.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={i === signIndex}
                    onClick={() => setSignIndex(i)}
                  >
                    {s.title}
                  </button>
                ))}
              </div>
              <p aria-live="polite">{sign.text}</p>
              <p className="cst-note">{DISCLAIMER}</p>
            </>
          )}
        </div>
        <div className="cst-intro-nav">
          {step === 0 ? (
            <Link href={SESSION_PATH} className="cst-quiet">
              דילוג
            </Link>
          ) : (
            <button
              type="button"
              className="cst-quiet"
              onClick={() => setStep(step - 1)}
            >
              חזרה
            </button>
          )}
          {intro ? (
            <button
              type="button"
              className="cst-go"
              onClick={() => setStep(step + 1)}
            >
              {intro.next}
            </button>
          ) : (
            <>
              <Link href={DECK_PATH} className="cst-quiet">
                לקלפים
              </Link>
              <Link href={SESSION_PATH} className="cst-go">
                להתחיל סשן
              </Link>
            </>
          )}
        </div>
      </div>
    </ConstellationShell>
  );
}
