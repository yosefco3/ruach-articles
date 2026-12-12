import { useLayoutEffect, useRef, type ReactNode } from "react";

/** `<dialog>` של "השדה": לכידת פוקוס, Escape ולחיצה על הרקע לסגירה, והחזרת הפוקוס למי שפתח. */
export function Sheet({
  labelledBy,
  onClose,
  className = "",
  group,
  children,
}: {
  labelledBy: string;
  onClose: () => void;
  className?: string;
  group?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // סוגרים רק אם גם הלחיצה התחילה על הרקע: סימון טקסט שנגמר מחוץ לחלון לא מוחק אותו
  const pressedBackdrop = useRef(false);
  // layout effect: הניקוי רץ לפני שה-dialog יוצא מה-DOM, ולכן close() מחזיר את הפוקוס
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`cst-sheet ${className}`.trim()}
      data-group={group}
      aria-labelledby={labelledBy}
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={e => {
        pressedBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={e => {
        if (e.target === e.currentTarget && pressedBackdrop.current) onClose();
      }}
    >
      {children}
    </dialog>
  );
}
