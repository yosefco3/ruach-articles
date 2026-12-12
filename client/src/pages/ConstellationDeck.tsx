import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { CardSheet } from "./constellation/CardSheet";
import { ConstellationShell } from "./constellation/ConstellationShell";
import { cardFromSearch, searchDeck } from "./constellation/model";

const DECK_PATH = "/constellation/cards";

/**
 * חפיסת 80 הקלפים: מדף לכל קבוצה, חיפוש, וקלף שנפתח מלמטה.
 * הקלף הפתוח נמצא בכתובת (?card=id), כך שכפתור "חזרה" בטלפון סוגר אותו ולא יוצא מהעמוד.
 */
export default function ConstellationDeck() {
  useDocumentTitle("הקלפים | השדה");
  const [query, setQuery] = useState("");
  const [, navigate] = useLocation();
  const search = useSearch();
  // השרת מכיר את ?card=, והרינדור הראשון בדפדפן עוד לא: פותחים רק אחרי ה-hydration
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const open = mounted ? cardFromSearch(search) : undefined;
  const groups = searchDeck(query);

  const openCard = (id: string) =>
    navigate(`${DECK_PATH}?card=${id}`, { state: { fromDeck: true } });
  // back() אסינכרוני: לחיצה כפולה על "סגירה" לא תחזור שני צעדים ותצא מהחפיסה
  const closing = useRef(false);
  useEffect(() => {
    closing.current = false;
  }, [search]);
  const closeCard = () => {
    if (closing.current) return;
    closing.current = true;
    if (window.history.state?.fromDeck) window.history.back();
    else navigate(DECK_PATH, { replace: true });
  };

  return (
    <ConstellationShell>
      <div className="cst-deck">
        <div className="cst-deck-head">
          <h1>הקלפים</h1>
          <Link href="/constellation" className="cst-quiet">
            מה זה?
          </Link>
        </div>
        <input
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="חיפוש קלף"
          aria-label="חיפוש קלף"
        />
        {groups.map(g => (
          <section
            key={g.id}
            data-group={g.id}
            aria-labelledby={`cst-group-${g.id}`}
          >
            <h2 id={`cst-group-${g.id}`}>{g.title}</h2>
            <ul className="cst-shelf">
              {g.cards.map(c => (
                <li key={c.id}>
                  <button type="button" onClick={() => openCard(c.id)}>
                    {c.image ? (
                      <>
                        <img
                          src={c.image}
                          alt=""
                          width={720}
                          height={1080}
                          loading="lazy"
                          decoding="async"
                        />
                        <span>{c.title}</span>
                      </>
                    ) : (
                      <span className="cst-words">{c.title}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="cst-note" role="status">
          {groups.length === 0 ? "לא נמצא קלף כזה. אפשר לנסות מילה אחרת." : ""}
        </p>
      </div>
      {open && <CardSheet key={open.id} card={open} onClose={closeCard} />}
    </ConstellationShell>
  );
}
