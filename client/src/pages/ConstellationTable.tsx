import { useEffect, useRef, useState } from "react";
import { RotateCw, X } from "lucide-react";
import { Link, useLocation, useSearch } from "wouter";
import {
  GAZE_STEP,
  SPREADS,
  addFigure,
  getCard,
  removeFigure,
  renameFigure,
  startTable,
  turnFigure,
  type TableState,
} from "@shared/constellation";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { ConstellationShell } from "./constellation/ConstellationShell";
import { TableBoard } from "./constellation/TableBoard";
import {
  AddFigureSheet,
  NameSheet,
  SignsSheet,
} from "./constellation/TableDialogs";
import { figureName, spreadFromSearch } from "./constellation/model";

type OpenDialog =
  | { type: "signs" }
  | { type: "add" }
  | { type: "new"; cardId: string }
  | { type: "rename"; id: string };

/**
 * השולחן לבדו, על כל המסך, לבדיקה בטלפון (M2). שום דבר לא נשמר: הסשן והשמירה ב-M3.
 * כל פריסה שומרת את השולחן שלה כל עוד העמוד פתוח, כך שמעבר ביניהן לא מוחק.
 */
export default function ConstellationTable() {
  useDocumentTitle("השולחן | השדה");
  const [, navigate] = useLocation();
  const search = useSearch();
  // השרת מכיר את ?spread=, והרינדור הראשון בדפדפן עוד לא: קוראים אותו רק אחרי ה-hydration
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const spread = spreadFromSearch(mounted ? search : "");

  const [tables, setTables] = useState<Record<string, TableState>>({});
  const table = tables[spread.id] ?? startTable(spread);
  const update = (change: (table: TableState) => TableState) =>
    setTables(all => {
      const before = all[spread.id] ?? startTable(spread);
      const after = change(before);
      return after === before ? all : { ...all, [spread.id]: after };
    });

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

  return (
    <ConstellationShell>
      <div className="cst-full" ref={root}>
        <h1 className="sr-only">השולחן</h1>
        <div className="cst-bar">
          {selected ? (
            <>
              <strong>{figureName(selected)}</strong>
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
              <Link
                href="/constellation"
                className="cst-icon"
                aria-label="יציאה"
              >
                <X aria-hidden="true" />
              </Link>
              <select
                aria-label="פריסה"
                value={spread.id}
                onChange={e =>
                  navigate(`/constellation/table?spread=${e.target.value}`, {
                    replace: true,
                  })
                }
              >
                {SPREADS.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setDialog({ type: "signs" })}
              >
                מה זה?
              </button>
              <button
                type="button"
                className="cst-gold"
                data-add
                onClick={() => setDialog({ type: "add" })}
              >
                + דמות
              </button>
            </>
          )}
        </div>
        <TableBoard
          key={spread.id}
          table={table}
          update={update}
          selectedId={selected?.id ?? null}
          onSelect={setSelectedId}
          guide={spread.guidance.placing}
        />
      </div>
      {dialog?.type === "signs" && <SignsSheet onClose={close} />}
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
    </ConstellationShell>
  );
}
