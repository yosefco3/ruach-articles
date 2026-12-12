import type { ConstellationCard } from "@shared/constellation";
import { Sheet } from "./Sheet";

/** תוכן הקלף: שורה למתחילים, השכבה המערכתית והשאלות. */
export function CardText({ card }: { card: ConstellationCard }) {
  return (
    <>
      <p className="cst-plain">{card.plain}</p>
      <h3>בשפה של קונסטלציה</h3>
      <p>{card.systemic}</p>
      <h3>שאלות</h3>
      <ul>
        {card.reflection.map(q => (
          <li key={q}>{q}</li>
        ))}
      </ul>
    </>
  );
}

/** קלף פתוח שעולה מלמטה. */
export function CardSheet({
  card,
  onClose,
}: {
  card: ConstellationCard;
  onClose: () => void;
}) {
  return (
    <Sheet labelledBy="cst-sheet-title" group={card.group} onClose={onClose}>
      <div className="cst-sheet-body">
        <button type="button" className="cst-quiet" onClick={onClose}>
          סגירה
        </button>
        <div className={card.image ? "cst-sheet-top" : undefined}>
          {card.image && (
            <img src={card.image} alt="" width={720} height={1080} />
          )}
          <h2
            id="cst-sheet-title"
            className={card.image ? undefined : "cst-sentence"}
          >
            {card.title}
          </h2>
        </div>
        <CardText card={card} />
      </div>
    </Sheet>
  );
}
