import { setNotes, setSentence } from "@shared/rikma/session";
import { RIKMA_SENTENCE_MAX } from "@shared/rikma/types";
import type { RikmaStepProps } from "./IntentionStep";
import { T } from "./text";

/**
 * שלב הסגירה: לכל דמות משפט אחד (רשות), עם הצעות שנפתחות בלחיצה,
 * מה לא אומרים, והערות לעצמך. עמוד בלי שולחן.
 */
export function ClosingStep({ session, change }: RikmaStepProps) {
  return (
    <>
      <h1 tabIndex={-1}>{T.steps.closing}</h1>
      <p>{T.closing.lead}</p>
      <p className="cst-note">{T.closing.optional}</p>

      <div className="rkm-dont">
        <h2 className="rkm-subhead">{T.closing.dontTitle}</h2>
        <ul className="rkm-rules">
          {T.closing.dont.map(line => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>

      {session.figures.map(f => {
        const value =
          session.sentences.find(x => x.figureId === f.id)?.text ?? "";
        const id = `rkm-sentence-${f.id}`;
        return (
          <div key={f.id} className="rkm-sentence">
            <label htmlFor={id}>{T.closing.sentenceLabel(f.name)}</label>
            <textarea
              id={id}
              rows={2}
              maxLength={RIKMA_SENTENCE_MAX}
              value={value}
              placeholder={T.closing.placeholder}
              data-testid="rkm-sentence"
              data-figure={f.id}
              onChange={e =>
                change(s => setSentence(s, f.id, e.target.value, Date.now()))
              }
            />
            <details className="rkm-suggest">
              <summary data-testid="rkm-suggest" data-figure={f.id}>
                {T.closing.suggestTitle}
              </summary>
              <div className="cst-chips" role="group">
                {T.closing.suggestions.map(text => (
                  <button
                    key={text}
                    type="button"
                    data-testid="rkm-suggestion"
                    data-figure={f.id}
                    onClick={() =>
                      change(s => setSentence(s, f.id, text, Date.now()))
                    }
                  >
                    {text}
                  </button>
                ))}
              </div>
            </details>
          </div>
        );
      })}

      <label className="cst-field">
        {T.closing.notes}
        <textarea
          rows={4}
          value={session.notes}
          data-testid="rkm-notes"
          onChange={e => change(s => setNotes(s, e.target.value, Date.now()))}
        />
      </label>
    </>
  );
}
