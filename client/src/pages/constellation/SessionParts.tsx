import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Link } from "wouter";
import {
  SENTENCES,
  SESSION_STEPS,
  type SessionStep,
} from "@shared/constellation";
import { Sheet } from "./Sheet";
import { STEP_TITLES, WHY } from "./sessionText";

/** יציאה ופס ההתקדמות. הסשן כבר שמור, ולכן היציאה לא שואלת. */
export function StepHeader({ step }: { step: SessionStep }) {
  const at = SESSION_STEPS.indexOf(step);
  return (
    <>
      <Link href="/constellation" className="cst-icon" aria-label="יציאה">
        <X aria-hidden="true" />
      </Link>
      <div className="cst-steps">
        <span>
          {STEP_TITLES[step]}
          <span className="sr-only">
            , שלב {at + 1} מתוך {SESSION_STEPS.length}
          </span>
        </span>
        <div aria-hidden="true">
          {SESSION_STEPS.map((s, i) => (
            <i key={s} data-on={i <= at || undefined} />
          ))}
        </div>
      </div>
    </>
  );
}

/**
 * "למה?" שנפתח בלחיצה, ליד ההוראה של השלב. ליד השולחן הוא צף (`floating`) ונסגר בנגיעה
 * הבאה, כי הסבר שדוחף את השולחן היה מכווץ את ההצבה.
 */
export function Why({
  step,
  floating = false,
}: {
  step: keyof typeof WHY;
  floating?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open || !floating) return;
    const close = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close, true);
    return () => document.removeEventListener("pointerdown", close, true);
  }, [open, floating]);
  return (
    <div
      ref={root}
      className="cst-why-toggle"
      data-floating={floating || undefined}
    >
      <button
        type="button"
        className="cst-link"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        למה?
      </button>
      {open && <p className="cst-why">{WHY[step]}</p>}
    </div>
  );
}

/** "איך אני מרגיש עכשיו", 1 עד 10. */
export function FeelingScale({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | null;
  onChange: (value: number) => void;
}) {
  return (
    <div role="group" aria-label={label}>
      <div className="cst-scale">
        {Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            onClick={() => onChange(n)}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="cst-scale-ends">
        <span>1 קשה</span>
        <span>10 טוב</span>
      </div>
    </div>
  );
}

export function EranLine() {
  return (
    <p className="cst-eran">
      אם עלה משהו קשה, אפשר לדבר עם אדם קרוב, או עם ער&quot;ן:{" "}
      <a href="tel:1201">1201</a>.
    </p>
  );
}

/** הערה לדמות. החלון בראש המסך, כדי שהמקלדת לא תכסה אותו. */
export function NoteSheet({
  title,
  initial,
  onSubmit,
  onClose,
}: {
  title: string;
  initial: string;
  onSubmit: (note: string) => void;
  onClose: () => void;
}) {
  const [note, setNote] = useState(initial);
  return (
    <Sheet labelledBy="cst-note-title" className="cst-top" onClose={onClose}>
      <form
        className="cst-name"
        onSubmit={e => {
          e.preventDefault();
          onSubmit(note);
        }}
      >
        <h2 id="cst-note-title">{title}</h2>
        <label>
          מה עלה לך?
          <textarea
            autoFocus
            rows={4}
            value={note}
            maxLength={2000}
            onChange={e => setNote(e.target.value)}
          />
        </label>
        <div>
          <button type="button" className="cst-quiet" onClick={onClose}>
            ביטול
          </button>
          <button type="submit" className="cst-go">
            שמירה
          </button>
        </div>
      </form>
    </Sheet>
  );
}

export function SentenceListSheet({
  onPick,
  onClose,
}: {
  onPick: (cardId: string) => void;
  onClose: () => void;
}) {
  return (
    <Sheet labelledBy="cst-list-title" group="sentence" onClose={onClose}>
      <div className="cst-add-head">
        <h2 id="cst-list-title">משפטי ריפוי</h2>
        <button type="button" className="cst-quiet" onClick={onClose}>
          סגירה
        </button>
      </div>
      <ul className="cst-sentences">
        {SENTENCES.map(card => (
          <li key={card.id}>
            <button type="button" onClick={() => onPick(card.id)}>
              {card.title}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/** הכפתורים שבתחתית כל שלב. */
export function StepNav({
  next,
  onNext,
  onBack,
  disabled,
  children,
}: {
  next: string;
  onNext: () => void;
  onBack?: () => void;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="cst-step-nav">
      {onBack ? (
        <button type="button" className="cst-quiet" onClick={onBack}>
          חזרה
        </button>
      ) : (
        <span />
      )}
      {children}
      <button
        type="button"
        className="cst-go"
        disabled={disabled}
        onClick={onNext}
      >
        {next}
      </button>
    </div>
  );
}
