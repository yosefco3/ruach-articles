import { useState } from "react";
import { X } from "lucide-react";
import {
  addRikmaFigure,
  removeRikmaFigure,
  setIntention,
  setOpening,
} from "@shared/rikma/session";
import {
  RIKMA_MAX_FIGURES,
  RIKMA_NAME_MAX,
  type FigureKind,
  type RikmaSession,
} from "@shared/rikma/types";
import { T } from "./text";

const INTENTION_MAX = 200;

const KINDS: FigureKind[] = ["person", "group", "abstract"];

export interface RikmaStepProps {
  session: RikmaSession;
  change: (fn: (s: RikmaSession) => RikmaSession) => void;
}

/** שלב הכוונה: פתיחה (שאלה או בחינה), נוסח, והדמויות שעל השולחן. */
export function IntentionStep({ session, change }: RikmaStepProps) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<FigureKind>("person");
  const full = session.figures.length >= RIKMA_MAX_FIGURES;

  const add = () => {
    const clean = name.trim();
    if (!clean || full) return;
    change(s => addRikmaFigure(s, clean, kind, Date.now()));
    setName("");
  };

  return (
    <>
      <h1 tabIndex={-1}>{T.steps.intention}</h1>
      <p>{T.intention.lead}</p>
      {session.insideOf && (
        <p className="cst-note">
          {T.intention.insideLead(session.insideOf.name)}
        </p>
      )}

      <div className="rkm-openings">
        <label>
          <input
            type="radio"
            name="rkm-opening"
            checked={session.opening === "question"}
            data-testid="rkm-opening-question"
            onChange={() => change(s => setOpening(s, "question", Date.now()))}
          />
          {T.intention.openQuestion}
        </label>
        <label>
          <input
            type="radio"
            name="rkm-opening"
            checked={session.opening === "explore"}
            data-testid="rkm-opening-explore"
            onChange={() => change(s => setOpening(s, "explore", Date.now()))}
          />
          {T.intention.openExplore}
        </label>
      </div>

      {session.opening === "question" ? (
        <>
          <label className="cst-field">
            <span className="sr-only">{T.intention.openQuestion}</span>
            <textarea
              rows={3}
              maxLength={INTENTION_MAX}
              data-testid="rkm-question"
              value={session.intention}
              placeholder={T.intention.placeholder}
              onChange={e =>
                change(s => setIntention(s, e.target.value, Date.now()))
              }
            />
          </label>
          <div className="cst-chips" role="group">
            {T.intention.templates.map(template => (
              <button
                key={template}
                type="button"
                onClick={() =>
                  change(s => setIntention(s, template, Date.now()))
                }
              >
                {template}
              </button>
            ))}
          </div>
          <h2 className="rkm-subhead">{T.intention.rulesTitle}</h2>
          <ul className="rkm-rules">
            {T.intention.rules.map(rule => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p className="cst-note">{T.intention.exploreHint}</p>
          <label className="cst-field">
            <span className="sr-only">{T.intention.openExplore}</span>
            <textarea
              rows={2}
              maxLength={INTENTION_MAX}
              data-testid="rkm-question"
              value={session.intention}
              placeholder={T.intention.explorePlaceholder}
              onChange={e =>
                change(s => setIntention(s, e.target.value, Date.now()))
              }
            />
          </label>
        </>
      )}

      <div data-testid="rkm-intention" className="rkm-figures">
        <h2 className="rkm-subhead">{T.intention.figuresTitle}</h2>
        <p className="cst-note">{T.intention.figuresLead}</p>
        <form
          className="rkm-add"
          onSubmit={e => {
            e.preventDefault();
            add();
          }}
        >
          <input
            type="text"
            maxLength={RIKMA_NAME_MAX}
            value={name}
            placeholder={T.intention.namePlaceholder}
            aria-label={T.intention.namePlaceholder}
            data-testid="rkm-figure-name"
            onChange={e => setName(e.target.value)}
          />
          <div
            className="cst-chips"
            role="group"
            aria-label={T.intention.figuresTitle}
          >
            {KINDS.map(k => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                data-testid={`rkm-kind-${k}`}
                onClick={() => setKind(k)}
              >
                {T.kinds[k]}
              </button>
            ))}
          </div>
          <button
            type="submit"
            className="cst-go"
            data-testid="rkm-figure-add"
            disabled={!name.trim() || full}
          >
            {T.intention.add}
          </button>
        </form>
        <p className="cst-note">{T.intention.count(session.figures.length)}</p>
        {full && <p className="cst-note">{T.intention.full}</p>}
        {session.figures.length > 0 && (
          <ul className="rkm-figure-list">
            {session.figures.map(f => (
              <li key={f.id}>
                <span className="rkm-figure-name">{f.name}</span>
                <span className="rkm-figure-kind">{T.kinds[f.kind]}</span>
                <button
                  type="button"
                  className="cst-icon"
                  aria-label={T.intention.remove(f.name)}
                  onClick={() =>
                    change(s => removeRikmaFigure(s, f.id, Date.now()))
                  }
                >
                  <X aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="cst-note">{T.intention.notOnTable}</p>
      </div>
    </>
  );
}
