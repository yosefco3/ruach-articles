import { canDraw, cardKey, cardsOfKey } from "@shared/rikma/cards";
import { canOpenInside } from "@shared/rikma/nested";
import { figureById } from "@shared/rikma/session";
import type { RikmaCard, RikmaSession } from "@shared/rikma/types";
import { T } from "./text";

/**
 * הפעולות על הדמות שנבחרה: שליפת קלף דמות, שליפת קלף מבט אל כל דמות אחרת,
 * ובשלב התיקון גם פתיחת הצבה בתוך קבוצה. כפתור שלא ניתן ללחוץ מסביר למה.
 */
export function CardActions({
  session,
  figureId,
  onDraw,
  onOpenInside,
}: {
  session: RikmaSession;
  figureId: string;
  onDraw: (kind: RikmaCard["kind"], from: string, to?: string) => void;
  onOpenInside: (figureId: string) => void;
}) {
  const figure = figureById(session, figureId);
  if (!figure) return null;
  const others = session.figures.filter(f => f.id !== figureId);
  const figureCheck = canDraw(session, "figure", figureId);
  // כשכבר מונח קלף א על המפתח, הכפתור אומר שזה קלף ב
  const label = (
    text: string,
    kind: RikmaCard["kind"],
    from: string,
    to?: string
  ) =>
    cardsOfKey(session, cardKey(kind, from, to)).length === 1
      ? T.cards.secondLabel(text)
      : text;
  const inside =
    session.step === "adjusting" && canOpenInside(session, figureId);
  return (
    <div className="rkm-actions-panel" data-testid="rkm-card-actions">
      <h3 className="cst-kicker">{figure.name}</h3>
      <div className="rkm-action">
        <button
          type="button"
          className="rkm-action-button"
          data-testid="rkm-draw-figure"
          disabled={!figureCheck.ok}
          onClick={() => onDraw("figure", figureId)}
        >
          {label(T.cards.drawFigure(figure.name), "figure", figureId)}
        </button>
        {!figureCheck.ok && (
          <p className="cst-note">{T.cards.block[figureCheck.reason]}</p>
        )}
      </div>
      {others.map(other => {
        const check = canDraw(session, "view", figureId, other.id);
        return (
          <div key={other.id} className="rkm-action">
            <button
              type="button"
              className="rkm-action-button"
              data-testid="rkm-draw-view"
              data-to={other.id}
              disabled={!check.ok}
              onClick={() => onDraw("view", figureId, other.id)}
            >
              {label(
                T.cards.drawView(figure.name, other.name),
                "view",
                figureId,
                other.id
              )}
            </button>
            {!check.ok && (
              <p className="cst-note">{T.cards.block[check.reason]}</p>
            )}
          </div>
        );
      })}
      {inside && (
        <div className="rkm-action">
          <button
            type="button"
            className="rkm-action-button"
            data-testid="rkm-open-inside"
            onClick={() => onOpenInside(figureId)}
          >
            {T.inside.open(figure.name)}
          </button>
          <p className="cst-note">{T.inside.openHint}</p>
        </div>
      )}
    </div>
  );
}
