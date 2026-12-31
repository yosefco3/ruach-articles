import { useState } from "react";
import { cardKey, cardsOfKey } from "@shared/rikma/cards";
import { figureById } from "@shared/rikma/session";
import type { RikmaCard, RikmaSession } from "@shared/rikma/types";
import { cardById, cardImagePath } from "@shared/tarot/cards";
import { trpc } from "@/lib/trpc";
import { Sheet } from "../constellation/Sheet";
import { toCardView } from "../tarot/model";
import { T } from "./text";

/**
 * חלון הקלף: התמונה, שם הקלף בעברית, הכיתוב (דמות או מבט), התקציר והפירוש
 * מ-tarot.getContent. כשעל אותו מפתח יש שני קלפים, שניהם מוצגים כתמונות ממוזערות.
 */
export function TarotCardSheet({
  session,
  card,
  onClose,
}: {
  session: RikmaSession;
  card: RikmaCard;
  onClose: () => void;
}) {
  const key = cardKey(card.kind, card.from, card.to);
  const pair = cardsOfKey(session, key);
  const [picked, setPicked] = useState(card.cardId);
  const shown = pair.find(c => c.cardId === picked) ?? card;
  const struct = cardById(shown.cardId);
  const name = struct?.he ?? shown.cardId;
  const { data: content } = trpc.tarot.getContent.useQuery();
  const view = content && struct ? toCardView(struct, content) : undefined;
  const nameOf = (id: string) => figureById(session, id)?.name ?? "";
  const caption =
    shown.kind === "figure"
      ? T.cards.captionFigure(nameOf(shown.from))
      : T.cards.captionView(nameOf(shown.from), nameOf(shown.to ?? ""));
  const ask =
    shown.kind === "figure"
      ? T.cards.askFigure(nameOf(shown.from))
      : T.cards.askView(nameOf(shown.from), nameOf(shown.to ?? ""));
  const titleId = "rkm-sheet-title";

  return (
    <Sheet labelledBy={titleId} onClose={onClose}>
      <div className="cst-sheet-body" data-testid="rkm-sheet">
        <button
          type="button"
          className="cst-quiet"
          data-testid="rkm-sheet-close"
          onClick={onClose}
        >
          {T.cards.close}
        </button>
        {pair.length > 1 ? (
          <>
            <div className="rkm-pair">
              {pair.map(c => (
                <button
                  key={c.cardId}
                  type="button"
                  aria-pressed={c.cardId === shown.cardId}
                  onClick={() => setPicked(c.cardId)}
                >
                  <img
                    src={cardImagePath(c.cardId)}
                    alt=""
                    width={600}
                    height={1030}
                  />
                  <span>{c.seq === 1 ? T.cards.first : T.cards.second}</span>
                </button>
              ))}
              <p className="cst-note rkm-pair-line">{T.cards.readPair}</p>
            </div>
            <h2 id={titleId}>{name}</h2>
            <p className="cst-note">{caption}</p>
          </>
        ) : (
          <div className="cst-sheet-top">
            <img
              src={cardImagePath(shown.cardId)}
              alt=""
              width={600}
              height={1030}
            />
            <div>
              <h2 id={titleId}>{name}</h2>
              <p className="cst-note">{caption}</p>
            </div>
          </div>
        )}
        <p className="cst-tip" data-testid="rkm-ask">
          {ask}
        </p>
        {view?.summary && <p className="cst-plain">{view.summary}</p>}
        {view?.interpretationHtml ? (
          <div
            className="rkm-interpretation"
            dangerouslySetInnerHTML={{ __html: view.interpretationHtml }}
          />
        ) : (
          <p className="cst-note">{T.cards.noText}</p>
        )}
      </div>
    </Sheet>
  );
}
