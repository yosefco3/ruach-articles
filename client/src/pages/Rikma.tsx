import { useState } from "react";
import { useLocation } from "wouter";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { ConstellationShell } from "./constellation/ConstellationShell";
import rikmaCss from "./rikma/rikma.css?inline";
import { T } from "./rikma/text";
import { useRikmaSession } from "./rikma/useRikmaSession";

/** עמוד הבית של "ריקמת הרוח": מה זה, והכניסה לסשן. */
export default function Rikma() {
  useDocumentTitle(T.name);
  const [, navigate] = useLocation();
  const { session, ready, start, reset } = useRikmaSession();
  const [confirming, setConfirming] = useState(false);

  const begin = () => {
    void start().then(() => navigate("/rikma/session"));
  };

  return (
    <ConstellationShell>
      <style dangerouslySetInnerHTML={{ __html: rikmaCss }} />
      <main className="rkm-home">
        <h1>{T.name}</h1>
        <p className="rkm-sub">{T.sub}</p>
        <p>{T.home.lead}</p>
        <ul className="rkm-points">
          {T.home.points.map(point => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        <div className="rkm-actions">
          {session ? (
            <>
              <button
                type="button"
                className="cst-go"
                data-testid="rkm-continue"
                onClick={() => navigate("/rikma/session")}
              >
                {T.home.continue}
              </button>
              {!confirming && (
                <button
                  type="button"
                  className="cst-quiet"
                  data-testid="rkm-fresh"
                  onClick={() => setConfirming(true)}
                >
                  {T.home.fresh}
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              className="cst-go"
              data-testid="rkm-start"
              disabled={!ready}
              onClick={begin}
            >
              {T.home.start}
            </button>
          )}
        </div>
        {session && confirming && (
          <div className="rkm-confirm">
            <p className="cst-note">{T.home.freshWarn}</p>
            <div>
              <button
                type="button"
                className="cst-quiet"
                data-testid="rkm-fresh-confirm"
                onClick={() => void reset().then(() => setConfirming(false))}
              >
                {T.home.freshConfirm}
              </button>
              <button
                type="button"
                className="cst-quiet"
                onClick={() => setConfirming(false)}
              >
                {T.nav.back}
              </button>
            </div>
          </div>
        )}
        <p className="cst-eran">{T.home.disclaimer}</p>
      </main>
    </ConstellationShell>
  );
}
