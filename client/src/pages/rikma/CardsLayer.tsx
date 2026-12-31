import type { Point, Size } from "@shared/constellation/table";
import { cardKey, cardsOfKey, viewPairs } from "@shared/rikma/cards";
import {
  cardBox,
  figureCardPoint,
  viewCardPoint,
  viewLine,
} from "@shared/rikma/layout";
import { figureById } from "@shared/rikma/session";
import type { RikmaCard, RikmaSession } from "@shared/rikma/types";
import { cardById, cardImagePath } from "@shared/tarot/cards";
import { T } from "./text";

export interface CardsLayerCtx {
  size: Size;
  token: number;
  centerOf: (id: string) => Point | undefined;
  draggingId: string | null;
}

/**
 * שכבת הקלפים על השולחן: קווי מבט עם חץ לכל זוג כיווני שיש לו קלפים,
 * וכל קלף ככפתור קטן במקומו. לחיצה על קלף פותחת את החלון שלו.
 */
export function CardsLayer({
  session,
  ctx,
  onOpen,
  selectedId,
}: {
  selectedId?: string | null;
  session: RikmaSession;
  ctx: CardsLayerCtx;
  onOpen: (card: RikmaCard) => void;
}) {
  const { size, token, centerOf } = ctx;
  const box = cardBox(token);
  const nameOf = (id?: string) =>
    id ? (figureById(session, id)?.name ?? "") : "";

  const lines = viewPairs(session).flatMap(pair => {
    const from = centerOf(pair.from);
    const to = centerOf(pair.to);
    if (!from || !to) return [];
    const key = cardKey("view", pair.from, pair.to);
    return [{ key, ...viewLine(from, to, token) }];
  });

  const placed = new Map(session.table.placed.map(p => [p.id, p]));
  const cards = session.cards.flatMap(card => {
    let point: Point;
    if (card.kind === "figure") {
      const center = centerOf(card.from);
      const p = placed.get(card.from);
      if (!center || !p) return [];
      point = figureCardPoint(center, token, card.seq - 1, size);
    } else {
      const from = centerOf(card.from);
      const to = card.to ? centerOf(card.to) : undefined;
      if (!from || !to) return [];
      point = viewCardPoint(from, to, token, card.seq - 1, size);
    }
    const key = cardKey(card.kind, card.from, card.to);
    const name = cardById(card.cardId)?.he ?? card.cardId;
    const caption =
      card.kind === "figure"
        ? T.cards.captionFigure(nameOf(card.from))
        : T.cards.captionView(nameOf(card.from), nameOf(card.to));
    return [
      {
        card,
        key,
        point,
        name,
        caption,
        paired: cardsOfKey(session, key).length > 1,
      },
    ];
  });

  return (
    <div className="rkm-layer">
      <svg
        className="rkm-lines"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        aria-hidden="true"
      >
        <defs>
          <marker
            id="rkm-arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto"
          >
            <path className="rkm-arrow-head" d="M0,0 L10,5 L0,10 z" />
          </marker>
        </defs>
        {lines.map(line => (
          <line
            key={line.key}
            data-key={line.key}
            className="rkm-line"
            x1={line.a.x}
            y1={line.a.y}
            x2={line.b.x}
            y2={line.b.y}
            markerEnd="url(#rkm-arrow)"
          />
        ))}
      </svg>
      {cards.map(({ card, key, point, name, caption, paired }) => (
        <button
          key={card.cardId}
          type="button"
          className="rkm-card"
          data-testid="rkm-card"
          data-card={card.cardId}
          data-key={key}
          data-aside={card.from === selectedId || undefined}
          aria-label={T.cards.aria(name, caption)}
          style={{
            width: box.w,
            height: box.h,
            transform: `translate(${point.x - box.w / 2}px, ${point.y - box.h / 2}px)`,
          }}
          onPointerDown={e => e.stopPropagation()}
          onClick={() => onOpen(card)}
        >
          <img
            src={cardImagePath(card.cardId)}
            alt=""
            width={600}
            height={1030}
          />
          {paired && (
            <i className="rkm-card-seq">{T.cards.seq[card.seq - 1]}</i>
          )}
        </button>
      ))}
    </div>
  );
}
