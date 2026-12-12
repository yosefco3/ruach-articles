import type { ReactNode } from "react";
import css from "./constellation.css?inline";

/** המעטפת של "השדה". ה-CSS מוטבע בעמוד כדי שה-HTML מהשרת יגיע מעוצב (chunk עצל לא נטען ב-SSR). */
export function ConstellationShell({ children }: { children: ReactNode }) {
  return (
    <div className="cst" dir="rtl">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      {children}
    </div>
  );
}
