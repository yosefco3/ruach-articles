/** התוכן של שלבי הסשן שהם עמוד: כוונה, התבוננות, סגירה ושמירה. ההצבה והתיקון הם השולחן עצמו. */
import { useState } from "react";
import {
  SPREADS,
  changeSpread,
  describeTable,
  factLines,
  getCard,
  pickSentence,
  redrawResource,
  redrawSentence,
  saidSentences,
  sentenceFor,
  sentenceTargetsLeft,
  setFigureNote,
  type ConstellationSession,
  type Spread,
} from "@shared/constellation";
import { CardSheet } from "./CardSheet";
import { InterpretationPanel } from "./InterpretationPanel";
import { MiniTable } from "./MiniTable";
import {
  EranLine,
  FeelingScale,
  NoteSheet,
  SentenceListSheet,
  Why,
} from "./SessionParts";
import { figureName } from "./model";
import { GRIEF_SENTENCES, METHOD_NAME } from "./sessionText";

export interface StepProps {
  session: ConstellationSession;
  spread: Spread;
  update: (
    change: (session: ConstellationSession) => ConstellationSession
  ) => void;
}

export function IntentionStep({ session, spread, update }: StepProps) {
  return (
    <>
      <h1 tabIndex={-1}>על מה מסתכלים היום?</h1>
      <div className="cst-chips" role="group" aria-label="פריסה">
        {SPREADS.map(s => (
          <button
            key={s.id}
            type="button"
            aria-pressed={s.id === spread.id}
            onClick={() => update(now => changeSpread(now, s))}
          >
            {s.title}
          </button>
        ))}
      </div>
      <p className="cst-note">{spread.plain}</p>
      <label className="cst-field">
        {spread.intentionPrompt}
        <textarea
          rows={3}
          maxLength={500}
          value={session.intention}
          placeholder={`למשל: ${spread.intentionExample}`}
          onChange={e => {
            const intention = e.target.value;
            update(s => ({ ...s, intention }));
          }}
        />
      </label>
      <Why step="intention" />
      <p>איך אתה מרגיש עכשיו?</p>
      <FeelingScale
        label="איך אתה מרגיש עכשיו"
        value={session.feeling.before}
        onChange={before =>
          update(s => ({ ...s, feeling: { ...s.feeling, before } }))
        }
      />
    </>
  );
}

export function ObservingStep(props: StepProps) {
  return props.session.page === 0 ? (
    <TableOverview {...props} />
  ) : (
    <FigurePage {...props} />
  );
}

/** לפני הקלפים: השולחן כולו, מה רואים בו, והשאלה של הפריסה. */
function TableOverview({ session, spread }: StepProps) {
  const { placed } = session.table;
  const size = session.tableSize ?? { width: 390, height: 620 };
  const lines = factLines(describeTable(placed, size), placed, figureName);
  return (
    <>
      <h1 tabIndex={-1}>מה רואים על השולחן</h1>
      <div className="cst-overview">
        <MiniTable placed={placed} size={size} label="השולחן שלך" />
      </div>
      {lines.length > 0 && (
        <ul className="cst-facts">
          {lines.map(line => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      <p className="cst-question cst-in-guide">{spread.guidance.observing}</p>
    </>
  );
}

function FigurePage({ session, update }: StepProps) {
  const [writing, setWriting] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const { placed } = session.table;
  const figure = placed[session.page - 1];
  const card = getCard(figure?.movementCardId ?? "");
  if (!figure || !card) return null;
  const name = figureName(figure);
  return (
    <div data-group="movement" className="cst-figure-page">
      <div className="cst-hero">
        <img src={card.image} alt="" width={720} height={1080} />
        <MiniTable
          placed={placed}
          size={session.tableSize}
          highlight={figure.id}
          label={`המקום של ${name} על השולחן`}
        />
      </div>
      <div>
        <p className="cst-note">
          {session.page} מתוך {placed.length}:{" "}
          <button
            type="button"
            className="cst-link"
            onClick={() => setExplaining(true)}
          >
            {name}
          </button>
        </p>
        <h1 tabIndex={-1}>{card.title}</h1>
      </div>
      <p>{card.plain}</p>
      {card.reflection.map(q => (
        <p key={q} className="cst-question">
          {q}
        </p>
      ))}
      <button
        type="button"
        className="cst-note-button"
        data-filled={figure.note ? true : undefined}
        onClick={() => setWriting(true)}
      >
        {figure.note ?? "מה עלה לך? לכתוב הערה"}
      </button>
      <details>
        <summary>בשפה של קונסטלציה</summary>
        <p>{card.systemic}</p>
        <p className="cst-note">{METHOD_NAME}</p>
      </details>
      <Why step="observing" />
      {explaining && (
        <CardSheet
          card={getCard(figure.cardId)!}
          onClose={() => setExplaining(false)}
        />
      )}
      {writing && (
        <NoteSheet
          title={name}
          initial={figure.note ?? ""}
          onSubmit={note => {
            update(s => setFigureNote(s, figure.id, note));
            setWriting(false);
          }}
          onClose={() => setWriting(false)}
        />
      )}
    </div>
  );
}

export function ClosingStep(props: StepProps) {
  const { session, update } = props;
  if (session.page === 0) return <SentencePage {...props} />;
  if (session.page === 1) {
    const card = getCard(session.resourceCardId ?? "");
    if (!card) return null;
    return (
      <div className="cst-center" data-group="resource">
        <p className="cst-note">קלף אחד לקחת איתך</p>
        <img key={card.id} src={card.image} alt="" width={720} height={1080} />
        <h1 tabIndex={-1}>{card.title}</h1>
        <p>{card.plain}</p>
        <button
          type="button"
          className="cst-link"
          onClick={() => update(s => redrawResource(s))}
        >
          קלף אחר
        </button>
      </div>
    );
  }
  return (
    <>
      <h1 tabIndex={-1}>ואיך אתה מרגיש עכשיו?</h1>
      <FeelingScale
        label="איך אתה מרגיש עכשיו"
        value={session.feeling.after}
        onChange={after =>
          update(s => ({ ...s, feeling: { ...s.feeling, after } }))
        }
      />
      {session.feeling.before !== null && (
        <p className="cst-note">בהתחלה סימנת {session.feeling.before}.</p>
      )}
      <EranLine />
    </>
  );
}

function SentencePage({ session, spread, update }: StepProps) {
  const [choosing, setChoosing] = useState(false);
  const last = session.sentences.at(-1);
  const card = getCard(last?.cardId ?? "");
  const others = session.table.placed.filter(p => p.cardId !== "self");
  const target = others.find(p => p.id === last?.targetId);
  const said = new Set(saidSentences(session).map(e => e.targetId));
  const another = said.size > 0 && sentenceTargetsLeft(session).length > 0;
  if (!card) return null;
  return (
    <>
      <div className="cst-center" data-group="sentence">
        <p className="cst-note">
          אמור בקול{target ? ` אל ${figureName(target)}` : ""}:
        </p>
        <h1 key={card.id} tabIndex={-1} className="cst-say">
          {card.title}
        </h1>
        <p className="cst-note">{card.plain}</p>
        <div className="cst-links">
          <button
            type="button"
            className="cst-link"
            onClick={() => update(s => redrawSentence(s))}
          >
            משפט אחר
          </button>
          <button
            type="button"
            className="cst-link"
            onClick={() => setChoosing(true)}
          >
            לבחור מהרשימה
          </button>
        </div>
      </div>
      {GRIEF_SENTENCES.includes(card.id) && <EranLine />}
      {others.length > 1 && (
        <>
          <p>{another ? "משפט לדמות נוספת" : "למי?"}</p>
          <div className="cst-chips" role="group" aria-label="למי">
            {others.map(p => (
              <button
                key={p.id}
                type="button"
                aria-pressed={p.id === target?.id}
                data-said={said.has(p.id) || undefined}
                onClick={() => update(s => sentenceFor(s, p.id))}
              >
                {figureName(p)}
              </button>
            ))}
          </div>
        </>
      )}
      <p className="cst-note cst-in-guide">{spread.guidance.closing}</p>
      <Why step="closing" />
      {choosing && (
        <SentenceListSheet
          onPick={id => {
            update(s => pickSentence(s, id));
            setChoosing(false);
          }}
          onClose={() => setChoosing(false)}
        />
      )}
    </>
  );
}

export function SavedStep({
  session,
  update,
  unsaved,
}: StepProps & { unsaved: boolean }) {
  const { before, after } = session.feeling;
  const said = saidSentences(session);
  return (
    <>
      <h1 tabIndex={-1}>{unsaved ? "סוף הסשן" : "הסשן נשמר"}</h1>
      {!unsaved && (
        <p className="cst-note">
          {session.aiRequested
            ? "הוא נמצא במכשיר הזה. לפירוש נשלחו השולחן ומה שכתבת בסשן, בלי השמות שנתת לדמויות."
            : session.aiInterpretation
              ? // פירוש שהתקבל לפני שהכוונה וההערות נשלחו
                "הוא נמצא במכשיר הזה. לפירוש נשלחו רק הקלפים והמקומות שלהם."
              : "הוא נמצא במכשיר הזה, ולא נשלח לשום מקום."}
        </p>
      )}
      <div className="cst-pair">
        {(
          [
            ["לפני", session.initialLayout, session.tableSize],
            [
              "אחרי",
              session.finalLayout,
              session.adjustedSize ?? session.tableSize,
            ],
          ] as const
        ).map(([label, placed, size]) => (
          <figure key={label}>
            <MiniTable placed={placed} size={size} label={label} />
            <figcaption>{label}</figcaption>
          </figure>
        ))}
      </div>
      {before !== null && after !== null && (
        <p>
          התחלת ב־{before} וסיימת ב־{after}.
        </p>
      )}
      {said.map(({ targetId, cardId }) => {
        const target = session.table.placed.find(p => p.id === targetId);
        return (
          <p
            key={targetId ?? cardId}
            data-group="sentence"
            className="cst-question cst-tint"
          >
            {said.length > 1 && target && `אל ${figureName(target)}: `}
            {getCard(cardId)?.title}
          </p>
        );
      })}
      <label className="cst-field">
        משהו שתרצה לזכור?
        <textarea
          rows={4}
          maxLength={5000}
          value={session.notes}
          onChange={e => {
            const notes = e.target.value;
            update(s => ({ ...s, notes }));
          }}
        />
      </label>
      <InterpretationPanel
        session={session}
        onRequest={() => update(s => ({ ...s, aiRequested: true }))}
        onResult={aiInterpretation => update(s => ({ ...s, aiInterpretation }))}
      />
      <EranLine />
    </>
  );
}
