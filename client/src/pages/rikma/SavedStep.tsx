import { cardKey, cardsOfKey } from "@shared/rikma/cards";
import { restartFromScratch } from "@shared/rikma/nested";
import { figureById } from "@shared/rikma/session";
import type { RikmaSession } from "@shared/rikma/types";
import { cardById, cardImagePath } from "@shared/tarot/cards";
import { saveSession } from "./store";
import { T } from "./text";

/**
 * שלב השמירה: סיכום הסשן — השאלה, הקלפים לפי סדר השליפה, התיקון,
 * המשפטים וההערות. מכאן אפשר לחזור להורה, להתחיל מאפס או לפתוח סשן חדש.
 */
export function SavedStep({
  session,
  replace,
  onBackToParent,
  onFresh,
}: {
  session: RikmaSession;
  replace: (s: RikmaSession) => void;
  onBackToParent: () => void;
  onFresh: () => void;
}) {
  const nameOf = (id: string) => figureById(session, id)?.name ?? "";
  const movedNames = Array.from(
    new Set(session.moves.map(m => nameOf(m.figureId)).filter(Boolean))
  );
  const sentences = session.figures.flatMap(f => {
    const text = session.sentences.find(x => x.figureId === f.id)?.text;
    return text ? [{ id: f.id, name: f.name, text }] : [];
  });

  const again = () => {
    const next = restartFromScratch(session, crypto.randomUUID(), Date.now());
    void saveSession(next);
    replace(next);
  };

  return (
    <>
      <h1 tabIndex={-1}>{T.steps.saved}</h1>
      <p>{T.saved.lead}</p>

      <section className="rkm-summary">
        <h2 className="rkm-subhead">
          {session.opening === "question" ? T.saved.question : T.saved.explore}
        </h2>
        {session.intention.trim() && (
          <p className="cst-question">{session.intention}</p>
        )}
      </section>

      <section className="rkm-summary">
        <h2 className="rkm-subhead">{T.saved.cardsTitle}</h2>
        {session.cards.length === 0 ? (
          <p className="cst-note">{T.saved.noCards}</p>
        ) : (
          <ul className="rkm-saved-cards">
            {session.cards.map(card => {
              const name = cardById(card.cardId)?.he ?? card.cardId;
              const caption =
                card.kind === "figure"
                  ? T.cards.captionFigure(nameOf(card.from))
                  : T.cards.captionView(
                      nameOf(card.from),
                      nameOf(card.to ?? "")
                    );
              const key = cardKey(card.kind, card.from, card.to);
              const paired = cardsOfKey(session, key).length > 1;
              return (
                <li key={card.cardId} data-testid="rkm-saved-card">
                  <img
                    src={cardImagePath(card.cardId)}
                    alt=""
                    width={600}
                    height={1030}
                  />
                  <div>
                    <h3>
                      {name}
                      {paired && (
                        <i className="rkm-card-seq">
                          {T.cards.seq[card.seq - 1]}
                        </i>
                      )}
                    </h3>
                    <p className="cst-note">{caption}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rkm-summary">
        <h2 className="rkm-subhead">{T.saved.movesTitle}</h2>
        <p>{T.adjusting.moves(session.moves.length)}</p>
        {movedNames.length > 0 && (
          <p className="cst-note">{movedNames.join(", ")}</p>
        )}
      </section>

      <section className="rkm-summary">
        <h2 className="rkm-subhead">{T.saved.sentencesTitle}</h2>
        {sentences.length === 0 ? (
          <p className="cst-note">{T.saved.noSentences}</p>
        ) : (
          <ul className="rkm-saved-sentences">
            {sentences.map(s => (
              <li key={s.id}>
                <strong>{s.name}</strong>
                <p>{s.text}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {session.notes.trim() && (
        <section className="rkm-summary">
          <h2 className="rkm-subhead">{T.saved.notesTitle}</h2>
          <p className="rkm-saved-notes">{session.notes}</p>
        </section>
      )}

      <div className="rkm-actions">
        {session.insideOf && (
          <button
            type="button"
            className="cst-quiet"
            data-testid="rkm-saved-back"
            onClick={onBackToParent}
          >
            {T.inside.back}
          </button>
        )}
        {session.childId && (
          <button
            type="button"
            className="cst-go"
            data-testid="rkm-again"
            onClick={again}
          >
            {T.inside.again}
          </button>
        )}
        <button
          type="button"
          className="cst-quiet"
          data-testid="rkm-fresh"
          onClick={onFresh}
        >
          {T.saved.fresh}
        </button>
      </div>
      <p className="cst-note">{T.saved.freshWarn}</p>

      <p className="cst-eran">{T.saved.eran}</p>
    </>
  );
}
