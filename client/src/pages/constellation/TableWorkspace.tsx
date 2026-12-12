import { useEffect, useRef, useState, type ReactNode } from "react";
import { RotateCw } from "lucide-react";
import {
  GAZE_STEP,
  addFigure,
  getCard,
  removeFigure,
  renameFigure,
  turnFigure,
  type Size,
  type Spread,
  type TableState,
} from "@shared/constellation";
import { CardSheet } from "./CardSheet";
import { TableBoard } from "./TableBoard";
import { AddFigureSheet, NameSheet, SignsSheet } from "./TableDialogs";
import { figureName } from "./model";

type OpenDialog =
  | { type: "signs" }
  | { type: "card"; cardId: string }
  | { type: "add" }
  | { type: "new"; cardId: string }
  | { type: "rename"; id: string };

/**
 * השולחן עם הסרגל שלו והחלונות: הוספה, שם, הסרה והסבר. כשדמות נבחרת, הסרגל הוא שלה;
 * אחרת מוצג `idleBar`. המצב עצמו אצל מי שמשתמש בו.
 */
export function TableWorkspace({
  table,
  update,
  spread,
  idleBar,
  lead,
  guide,
  guideLead,
  frozen = false,
  onSize,
}: {
  table: TableState;
  update: (change: (table: TableState) => TableState) => void;
  spread: Spread;
  idleBar: ReactNode;
  lead?: ReactNode;
  guide: string;
  guideLead?: string;
  frozen?: boolean; // מסתכלים בלי לגעת
  onSize?: (size: Size) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const close = () => setDialog(null);
  // המזהים (p1, p2...) חוזרים בכל פריסה, ולכן בחירה לא עוברת מפריסה לפריסה
  useEffect(() => {
    setSelectedId(null);
    setDialog(null);
  }, [spread.id]);

  // הסרגל מתחלף כשבוחרים דמות או עוזבים אותה, והכפתור שנלחץ נעלם: מעבירים את הפוקוס במפורש
  const root = useRef<HTMLDivElement>(null);
  const focusNext = useRef<string | null>(null);
  useEffect(() => {
    if (!focusNext.current) return;
    root.current
      ?.querySelector<HTMLElement>(focusNext.current)
      ?.focus({ preventScroll: true });
    focusNext.current = null;
  });
  const placed = table.placed.find(p => p.id === selectedId);
  const selected = placed ?? table.waiting.find(f => f.id === selectedId);

  const add = (cardId: string, label: string) => {
    const next = addFigure(table, cardId, label);
    update(() => next);
    const { id } = next.waiting[next.waiting.length - 1];
    setSelectedId(id);
    focusNext.current = `[data-figure="${id}"]`;
    close();
  };

  const idle = !selected || frozen;

  return (
    <div className="cst-work" ref={root}>
      <div className="cst-bar">
        {!idle ? (
          <>
            <button
              type="button"
              className="cst-name-button"
              onClick={() =>
                setDialog({ type: "card", cardId: selected.cardId })
              }
            >
              {figureName(selected)}
            </button>
            {placed && (
              <button
                type="button"
                className="cst-icon"
                aria-label="סיבוב"
                onClick={() =>
                  update(t =>
                    turnFigure(t, placed.id, placed.rotation + GAZE_STEP)
                  )
                }
              >
                <RotateCw aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setDialog({ type: "rename", id: selected.id })}
            >
              שם
            </button>
            <button
              type="button"
              onClick={() => {
                update(t => removeFigure(t, selected.id));
                setSelectedId(null);
                focusNext.current = "[data-add]";
              }}
            >
              הסרה
            </button>
            <button
              type="button"
              className="cst-gold"
              onClick={() => {
                setSelectedId(null);
                focusNext.current = `[data-figure="${selected.id}"]`;
              }}
            >
              סיום
            </button>
          </>
        ) : (
          <>
            {idleBar}
            <button type="button" onClick={() => setDialog({ type: "signs" })}>
              מה זה?
            </button>
            <button
              type="button"
              className="cst-gold"
              data-add
              disabled={frozen}
              onClick={() => setDialog({ type: "add" })}
            >
              + דמות
            </button>
          </>
        )}
      </div>
      {lead}
      <TableBoard
        key={spread.id}
        table={table}
        update={frozen ? () => {} : update}
        selectedId={idle ? null : selected.id}
        onSelect={frozen ? () => {} : setSelectedId}
        guide={guide}
        guideLead={guideLead}
        onSize={onSize}
      />
      {dialog?.type === "signs" && <SignsSheet onClose={close} />}
      {dialog?.type === "card" && (
        <CardSheet card={getCard(dialog.cardId)!} onClose={close} />
      )}
      {dialog?.type === "add" && (
        <AddFigureSheet
          spread={spread}
          onPick={cardId => setDialog({ type: "new", cardId })}
          onClose={close}
        />
      )}
      {dialog?.type === "new" && (
        <NameSheet
          title={getCard(dialog.cardId)?.title ?? ""}
          plain={getCard(dialog.cardId)?.plain}
          submit="הוספה"
          onSubmit={label => add(dialog.cardId, label)}
          onClose={close}
        />
      )}
      {dialog?.type === "rename" && selected && (
        <NameSheet
          title={getCard(selected.cardId)?.title ?? ""}
          initial={selected.label}
          submit="שמירה"
          onSubmit={label => {
            update(t => renameFigure(t, dialog.id, label));
            close();
          }}
          onClose={close}
        />
      )}
    </div>
  );
}
