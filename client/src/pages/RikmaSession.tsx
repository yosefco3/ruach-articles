import { useEffect, useId, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Link, useLocation } from "wouter";
import { describeTable } from "@shared/constellation/describe";
import { factLines } from "@shared/constellation/facts";
import type { TableState, WaitingFigure } from "@shared/constellation/table";
import { drawCard } from "@shared/rikma/cards";
import { openInside } from "@shared/rikma/nested";
import {
  canGoBack,
  canGoNext,
  figureById,
  goBack,
  goNext,
  setTableSize,
  updateRikmaTable,
} from "@shared/rikma/session";
import {
  RIKMA_STEPS,
  type RikmaCard,
  type RikmaSession as Session,
  type RikmaStep,
} from "@shared/rikma/types";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { ConstellationShell } from "./constellation/ConstellationShell";
import { Sheet } from "./constellation/Sheet";
import { TableBoard } from "./constellation/TableBoard";
import { useWideScreen } from "./constellation/SessionGuide";
import { CardActions } from "./rikma/CardActions";
import { CardsLayer } from "./rikma/CardsLayer";
import { ClosingStep } from "./rikma/ClosingStep";
import { IntentionStep } from "./rikma/IntentionStep";
import rikmaCss from "./rikma/rikma.css?inline";
import { SavedStep } from "./rikma/SavedStep";
import { getSession, saveSession } from "./rikma/store";
import { TarotCardSheet } from "./rikma/TarotCardSheet";
import { T } from "./rikma/text";
import { useRikmaSession } from "./rikma/useRikmaSession";

const NEXT_LABEL: Record<RikmaStep, string> = {
  intention: T.intention.next,
  placing: T.placing.next,
  observing: T.observing.next,
  adjusting: T.adjusting.next,
  closing: T.closing.next,
  saved: T.nav.next,
};

/** פס ההתקדמות ויציאה. הסשן שמור, ולכן היציאה לא שואלת. */
function StepHeader({ step }: { step: RikmaStep }) {
  const at = RIKMA_STEPS.indexOf(step);
  return (
    <>
      <Link href="/rikma" className="cst-icon" aria-label={T.extra.exit}>
        <X aria-hidden="true" />
      </Link>
      <div className="cst-steps">
        <span>
          {T.steps[step]}
          <span className="sr-only">{T.stepOf(at + 1)}</span>
        </span>
        <div aria-hidden="true">
          {RIKMA_STEPS.map((s, i) => (
            <i key={s} data-on={i <= at || undefined} />
          ))}
        </div>
      </div>
    </>
  );
}

const FALLBACK = { width: 390, height: 620 };

/** עוברים בין השולחן הראשון לשולחן שבתוך הקבוצה: אותה חפיסה, ולכן הקלפים של האחד חסומים גם בשני. */
function sameDeck(target: Session, other: Session): Session {
  const used = new Set([
    ...target.usedCardIds,
    ...other.cards.map(c => c.cardId),
  ]);
  return { ...target, usedCardIds: Array.from(used), updatedAt: Date.now() };
}

/** מה רואים על השולחן, לשלב ההתבוננות. */
function tableFacts(session: Session): string[] {
  if (session.step !== "observing") return [];
  return factLines(
    describeTable(session.table.placed, session.tableSize ?? FALLBACK),
    session.table.placed,
    p => figureById(session, p.id)?.name ?? p.label ?? ""
  );
}

/** המדריך של הסשן: עמודה במסך רחב, וחלון מהרצועה בטלפון. */
function RikmaGuide({
  session,
  titleId,
  children,
}: {
  session: Session;
  titleId?: string;
  children?: ReactNode;
}) {
  const { step } = session;
  const facts = tableFacts(session);
  return (
    <aside className="cst-guide" aria-label={T.steps[step]}>
      <p className="cst-kicker">{T.stepOf(RIKMA_STEPS.indexOf(step) + 1)}</p>
      <h2 id={titleId}>{T.steps[step]}</h2>
      {step === "intention" && <p>{T.intention.lead}</p>}
      {step === "placing" && (
        <>
          <p>{T.placing.lead}</p>
          <p className="cst-guide-strong">{T.placing.guideLead}</p>
          <ol className="cst-todo">
            {T.placing.list.map(line => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          {session.table.waiting.length > 0 && (
            <p className="cst-tip">{T.placing.wait}</p>
          )}
        </>
      )}
      {step === "observing" && (
        <>
          <p>{T.observing.lead}</p>
          <p className="cst-guide-strong">{T.observing.locked}</p>
          {facts.length > 0 && (
            <>
              <h3 className="cst-kicker">{T.observing.factsTitle}</h3>
              <ul className="cst-facts">
                {facts.map(line => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </>
          )}
          <p className="cst-tip">{T.observing.cardsHint}</p>
        </>
      )}
      {step === "adjusting" && (
        <>
          <p>{T.adjusting.lead}</p>
          <p className="cst-guide-strong">
            {T.adjusting.moves(session.moves.length)}
          </p>
          <p className="cst-tip">{T.adjusting.hint}</p>
        </>
      )}
      {children}
      <ol className="cst-six">
        {RIKMA_STEPS.map(s => (
          <li key={s} aria-current={s === step ? "step" : undefined}>
            {T.steps[s]}
          </li>
        ))}
      </ol>
    </aside>
  );
}

/** בטלפון: שורה אחת של הדרכה שנפתחת למדריך המלא. */
function RikmaStrip({ session }: { session: Session }) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const { step } = session;
  const line =
    step === "intention"
      ? T.intention.lead
      : step === "placing"
        ? session.table.waiting.length > 0
          ? T.placing.wait
          : T.placing.guideLead
        : step === "observing"
          ? T.observing.locked
          : step === "adjusting"
            ? T.adjusting.moves(session.moves.length)
            : T.steps[step];
  return (
    <div className="cst-guide-strip">
      <p>{line}</p>
      <button type="button" className="cst-link" onClick={() => setOpen(true)}>
        {T.extra.more}
      </button>
      {open && (
        <Sheet labelledBy={titleId} onClose={() => setOpen(false)}>
          <div className="cst-sheet-body">
            <button
              type="button"
              className="cst-quiet"
              onClick={() => setOpen(false)}
            >
              {T.cards.close}
            </button>
            <RikmaGuide session={session} titleId={titleId} />
          </div>
        </Sheet>
      )}
    </div>
  );
}

/** הסשן של "ריקמת הרוח": שלב אחרי שלב, נשמר במכשיר בכל שינוי. */
export default function RikmaSession() {
  useDocumentTitle(T.name);
  const [, navigate] = useLocation();
  const { session, ready, change, replace, reset } = useRikmaSession();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openCard, setOpenCard] = useState<RikmaCard | null>(null);
  const [lockNudge, setLockNudge] = useState(0);
  const [actionsOpen, setActionsOpen] = useState(false); // בטלפון: חלון הקלפים של הדמות שנבחרה
  const wide = useWideScreen();
  const stepKey = session?.step;
  const sessionId = session?.id;

  useEffect(() => {
    if (ready && !session) navigate("/rikma", { replace: true });
  }, [ready, session, navigate]);

  useEffect(() => {
    setSelectedId(null);
    setOpenCard(null);
  }, [stepKey, sessionId]);

  useEffect(() => {
    setActionsOpen(false);
  }, [selectedId, stepKey, sessionId]);

  if (!session) {
    return (
      <ConstellationShell>
        <style dangerouslySetInnerHTML={{ __html: rikmaCss }} />
        <div className="cst-full cst-resume">
          <h1 className="sr-only">{T.name}</h1>
        </div>
      </ConstellationShell>
    );
  }

  const { step } = session;
  const onTable =
    step === "placing" || step === "observing" || step === "adjusting";
  const canAct = step === "observing" || step === "adjusting";
  const selectedFigureId =
    canAct && selectedId && session.table.placed.some(p => p.id === selectedId)
      ? selectedId
      : null;

  const facts = tableFacts(session);

  const draw = (kind: RikmaCard["kind"], from: string, to?: string) => {
    const now = Date.now();
    const next = drawCard(session, kind, from, to, now);
    if (next === session) return;
    change(() => next);
    setActionsOpen(false);
    const added = next.cards[next.cards.length - 1];
    if (added) setOpenCard(added);
  };

  const openInsideTable = (figureId: string) => {
    const now = Date.now();
    const res = openInside(session, figureId, crypto.randomUUID(), now);
    if (!res) return;
    // הילד נשמר עם updatedAt גדול בשנייה, כדי שהוא יהיה הסשן הנוכחי אחרי טעינה
    const child = { ...res.child, updatedAt: now + 1 };
    void saveSession(res.parent);
    replace(child);
  };

  const backToParent = () => {
    const parentId = session.parentId;
    if (!parentId) return;
    void getSession(parentId).then(parent => {
      if (!parent) return;
      setOpenCard(null);
      replace(sameDeck(parent, session));
    });
  };

  const toChild = () => {
    const childId = session.childId;
    if (!childId) return;
    void getSession(childId).then(child => {
      if (!child) return;
      setOpenCard(null);
      replace(sameDeck(child, session));
    });
  };

  const fresh = () => {
    void reset().then(() => navigate("/rikma"));
  };

  const tableUpdate = (fn: (t: TableState) => TableState) => {
    change(s => updateRikmaTable(s, fn, Date.now()));
    // נעול בהתבוננות: updateRikmaTable מחזיר את הסשן כמו שהוא, וטוקן שרונדר מחדש חוזר למקומו
    if (step === "observing") setLockNudge(n => n + 1);
  };

  const inside = session.insideOf && (
    <div className="rkm-inside">
      <p>{T.inside.banner(session.insideOf.name)}</p>
      <button type="button" className="cst-quiet" onClick={backToParent}>
        {T.inside.back}
      </button>
    </div>
  );

  const childLink = session.childId && !session.parentId && (
    <div className="rkm-inside">
      <button
        type="button"
        className="cst-quiet"
        data-testid="rkm-to-child"
        onClick={toChild}
      >
        {T.inside.toChild}
      </button>
    </div>
  );

  const links = (
    <>
      {inside}
      {childLink}
    </>
  );

  const strip = !wide && <RikmaStrip session={session} />;
  const actions = selectedFigureId && (
    <CardActions
      session={session}
      figureId={selectedFigureId}
      onDraw={draw}
      onOpenInside={openInsideTable}
    />
  );
  const table = (
    <TableBoard
      key={lockNudge}
      table={session.table}
      update={tableUpdate}
      selectedId={selectedId}
      onSelect={setSelectedId}
      guide={T.placing.guide}
      guideLead={T.placing.guideLead}
      onSize={size => change(s => setTableSize(s, size, Date.now()))}
      overlay={ctx => (
        <CardsLayer
          session={session}
          ctx={ctx}
          onOpen={setOpenCard}
          selectedId={selectedId}
        />
      )}
      figureView={(f: WaitingFigure) => {
        const fig = figureById(session, f.id);
        return fig
          ? { name: fig.name, kind: fig.kind }
          : { name: f.label ?? "", kind: "person" };
      }}
    />
  );

  return (
    <ConstellationShell>
      <style dangerouslySetInnerHTML={{ __html: rikmaCss }} />
      <div className="cst-full cst-guided">
        {wide && (
          <RikmaGuide session={session}>
            {actions}
            {canAct && !selectedFigureId && (
              <p className="cst-tip">{T.cards.pick}</p>
            )}
          </RikmaGuide>
        )}
        {onTable ? (
          <div className="cst-work">
            <div className="cst-bar">
              <StepHeader step={step} />
            </div>
            {links}
            {strip}
            {table}
            {!wide && step === "observing" && facts.length > 0 && (
              <div className="rkm-facts-panel">
                <h3>{T.observing.factsTitle}</h3>
                <ul className="cst-facts">
                  {facts.map(line => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            )}
            {!wide && canAct && (
              <div className="rkm-actions-bar">
                {selectedFigureId ? (
                  <button
                    type="button"
                    className="rkm-action-button"
                    data-testid="rkm-actions-open"
                    onClick={() => setActionsOpen(true)}
                  >
                    {T.cards.openActions(
                      figureById(session, selectedFigureId)?.name ?? ""
                    )}
                  </button>
                ) : (
                  <p className="cst-note">{T.cards.pick}</p>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="cst-bar">
              <StepHeader step={step} />
            </div>
            {strip}
            <div className="cst-page" key={step}>
              <div>
                {links}
                {step === "intention" ? (
                  <IntentionStep session={session} change={change} />
                ) : step === "closing" ? (
                  <ClosingStep session={session} change={change} />
                ) : step === "saved" ? (
                  <SavedStep
                    session={session}
                    replace={replace}
                    onBackToParent={backToParent}
                    onFresh={fresh}
                  />
                ) : (
                  <h1 tabIndex={-1}>{T.steps[step]}</h1>
                )}
              </div>
            </div>
          </>
        )}
        {step !== "saved" && (
          <div className="cst-step-nav">
            {canGoBack(session) ? (
              <button
                type="button"
                className="cst-quiet"
                data-testid="rkm-back"
                onClick={() => change(s => goBack(s, Date.now()))}
              >
                {T.nav.back}
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              className="cst-go"
              data-testid="rkm-next"
              disabled={!canGoNext(session)}
              onClick={() => change(s => goNext(s, Date.now()))}
            >
              {NEXT_LABEL[step]}
            </button>
          </div>
        )}
      </div>
      {!wide && actionsOpen && actions && (
        <Sheet
          labelledBy="rkm-actions-title"
          onClose={() => setActionsOpen(false)}
        >
          <div className="cst-sheet-body">
            <h2 id="rkm-actions-title" className="sr-only">
              {T.cards.pick}
            </h2>
            <button
              type="button"
              className="cst-quiet"
              data-testid="rkm-actions-close"
              onClick={() => setActionsOpen(false)}
            >
              {T.cards.close}
            </button>
            {actions}
          </div>
        </Sheet>
      )}
      {openCard && (
        <TarotCardSheet
          key={openCard.cardId}
          session={session}
          card={openCard}
          onClose={() => setOpenCard(null)}
        />
      )}
    </ConstellationShell>
  );
}
