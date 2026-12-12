import {
  toTablePoint,
  getCard,
  type Placement,
  type Size,
} from "@shared/constellation";
import { figureName, focusBackground, gazeWords } from "./model";

const DEFAULT_SIZE: Size = { width: 390, height: 620 };

/**
 * השולחן במבט מלמעלה, בלי מגע. שומר על היחסים של השולחן שבו הציבו, כי בשולחן מכווץ
 * החץ של דמות כבר לא פונה אל מי שהיא הסתכלה עליו.
 */
export function MiniTable({
  placed,
  size,
  highlight,
  label,
}: {
  placed: readonly Placement[];
  size: Size | null;
  highlight?: string;
  label: string;
}) {
  const table = size ?? DEFAULT_SIZE;
  const described = placed
    .map(p => `${figureName(p)}, החץ ${gazeWords(p.rotation)}`)
    .join(". ");
  return (
    <div
      className="cst-mini"
      role="img"
      aria-label={`${label}. ${described}`}
      style={{ aspectRatio: `${table.width} / ${table.height}` }}
    >
      {placed.map(p => {
        const card = getCard(p.cardId);
        const at = toTablePoint(p, table);
        return (
          <span
            key={p.id}
            data-on={p.id === highlight || undefined}
            style={{
              left: `${(at.x / table.width) * 100}%`,
              top: `${(at.y / table.height) * 100}%`,
            }}
          >
            <b style={{ transform: `rotate(${p.rotation}deg)` }} />
            {card?.focus && (
              <i
                style={{
                  backgroundImage: `url(${card.image})`,
                  ...focusBackground(card.focus),
                }}
              />
            )}
          </span>
        );
      })}
    </div>
  );
}
