import { useState } from "react";
import type { Spread } from "@shared/constellation";
import { DISCLAIMER, SIGNS, SIGNS_TITLE } from "./content";
import { figuresToAdd, focusBackground } from "./model";
import { Sheet } from "./Sheet";

/** בחירת דמות להוספה. אותו קלף אפשר לבחור שוב. */
export function AddFigureSheet({
  spread,
  onPick,
  onClose,
}: {
  spread: Spread;
  onPick: (cardId: string) => void;
  onClose: () => void;
}) {
  return (
    <Sheet labelledBy="cst-add-title" onClose={onClose}>
      <div className="cst-add-head">
        <h2 id="cst-add-title">הוספת דמות</h2>
        <button type="button" className="cst-quiet" onClick={onClose}>
          סגירה
        </button>
      </div>
      <ul className="cst-add">
        {figuresToAdd(spread).map(card => (
          <li key={card.id}>
            <button type="button" onClick={() => onPick(card.id)}>
              <i
                style={{
                  backgroundImage: `url(${card.image})`,
                  ...(card.focus && focusBackground(card.focus)),
                }}
              />
              <span>{card.title}</span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/** שם אישי לדמות. החלון בראש המסך, כדי שהמקלדת של הטלפון לא תכסה אותו. */
export function NameSheet({
  title,
  plain,
  initial = "",
  submit,
  onSubmit,
  onClose,
}: {
  title: string;
  plain?: string; // מה הדמות, במשפט אחד
  initial?: string;
  submit: string;
  onSubmit: (label: string) => void;
  onClose: () => void;
}) {
  const [label, setLabel] = useState(initial);
  return (
    <Sheet labelledBy="cst-name-title" className="cst-top" onClose={onClose}>
      <form
        className="cst-name"
        onSubmit={e => {
          e.preventDefault();
          onSubmit(label);
        }}
      >
        <h2 id="cst-name-title">{title}</h2>
        {plain && <p className="cst-note">{plain}</p>}
        <label>
          שם אישי (לא חובה)
          <input
            autoFocus
            value={label}
            maxLength={24}
            autoComplete="off"
            enterKeyHint="done"
            onChange={e => setLabel(e.target.value)}
          />
        </label>
        <div>
          <button type="button" className="cst-quiet" onClick={onClose}>
            ביטול
          </button>
          <button type="submit" className="cst-go">
            {submit}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/** "מה זה?": שלושת הסימנים מהפתיחה, בלי לצאת מהשולחן. */
export function SignsSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet labelledBy="cst-signs-title" onClose={onClose}>
      <div className="cst-sheet-body">
        <button type="button" className="cst-quiet" onClick={onClose}>
          סגירה
        </button>
        <h2 id="cst-signs-title">{SIGNS_TITLE}</h2>
        {SIGNS.map(sign => (
          <div key={sign.id}>
            <h3>{sign.title}</h3>
            <p>{sign.text}</p>
          </div>
        ))}
        <p className="cst-note cst-signs-note">{DISCLAIMER}</p>
      </div>
    </Sheet>
  );
}
