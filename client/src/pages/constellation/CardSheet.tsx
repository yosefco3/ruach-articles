import { useLayoutEffect, useRef } from "react";
import type { ConstellationCard } from "@shared/constellation";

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

/** קלף פתוח שעולה מלמטה. `<dialog>` נותן לכידת פוקוס, Escape והחזרת הפוקוס לקלף שנלחץ. */
export function CardSheet({
  card,
  onClose,
}: {
  card: ConstellationCard;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // layout effect: הניקוי רץ לפני שה-dialog יוצא מה-DOM, ולכן close() מחזיר את הפוקוס לקלף
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="cst-sheet"
      data-group={card.group}
      aria-labelledby="cst-sheet-title"
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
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
    </dialog>
  );
}
