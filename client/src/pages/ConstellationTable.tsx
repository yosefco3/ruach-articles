import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Link, useLocation, useSearch } from "wouter";
import { SPREADS, startTable, type TableState } from "@shared/constellation";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { ConstellationShell } from "./constellation/ConstellationShell";
import { TableWorkspace } from "./constellation/TableWorkspace";
import { spreadFromSearch } from "./constellation/model";

/**
 * השולחן לבדו, על כל המסך, בלי סשן: שום דבר לא נשמר (הסשן: ConstellationSession).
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

  return (
    <ConstellationShell>
      <div className="cst-full">
        <h1 className="sr-only">השולחן</h1>
        <TableWorkspace
          table={table}
          update={update}
          spread={spread}
          guide={spread.guidance.placing}
          idleBar={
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
            </>
          }
        />
      </div>
    </ConstellationShell>
  );
}
