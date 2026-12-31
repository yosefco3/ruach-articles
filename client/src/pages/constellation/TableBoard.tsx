import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  GAZE_STEP,
  angleBetween,
  getCard,
  keepInside,
  moveFigure,
  nearestFigure,
  pointAt,
  shortestTurn,
  toRelative,
  toTablePoint,
  tokenSize,
  turnFigure,
  waitingPoints,
  type Placement,
  type Point,
  type Size,
  type TableState,
  type WaitingFigure,
} from "@shared/constellation";
import { figureName, focusBackground, gazeWords } from "./model";

const DRAG_START = 6; // פיקסלים: פחות מזה נחשב לחיצה
const RING_GAP = 36; // מקצה הדמות אל טבעת הכיוונים, מעבר לחצי הדמות
const DOT_PAD = 22; // חצי יעד מגע של 44px
const KEY_STEP = 0.05;
const DIRECTIONS = Array.from({ length: 8 }, (_, i) => i * GAZE_STEP);

const place = ({ x, y }: Point, size: number) =>
  `translate(${x - size / 2}px, ${y - size / 2}px)`;

type Gesture =
  | { type: "press"; start: Point; id?: string; grab: Point; moved: boolean }
  | { type: "aim"; start: Point; id: string; moved: boolean }
  | { type: "twist"; id: string; fingers: number; rotation: number }
  | { type: "done" };

const useIsoLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * שולחן שאפשר לגעת בו. גרירה מזיזה; הטבעת או שתי אצבעות מסובבות; ובלי גרירה: לחיצה על דמות
 * ואז על השולחן, או חצים במקלדת (עם Shift מסובבים). בזמן גרירה המיקום נכתב ישר לאלמנט,
 * פעם אחת בפריים, והמצב מתעדכן רק כשעוזבים.
 * הדמויות מוצגות רק אחרי שהשולחן נמדד, ולכן הן לא ב-HTML של השרת.
 */
export function TableBoard({
  table,
  update,
  selectedId,
  onSelect,
  guide,
  guideLead,
  onSize,
  figureView,
  overlay,
}: {
  table: TableState;
  update: (change: (table: TableState) => TableState) => void;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  guide: string;
  guideLead?: string; // שורה מודגשת מעל ההנחיה
  onSize?: (size: Size) => void;
  figureView?: (figure: WaitingFigure) => { name: string; kind: string };
  overlay?: (ctx: {
    size: Size;
    token: number;
    centerOf: (id: string) => Point | undefined;
    draggingId: string | null;
  }) => ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);
  const frame = useRef(0);
  const reportSize = useRef(onSize);
  reportSize.current = onSize;
  const dragPos = useRef<Point | null>(null); // יחסי, כדי שישרוד שינוי גודל באמצע גרירה

  useIsoLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => {
      const measured = { width: el.clientWidth, height: el.clientHeight };
      setSize(measured);
      reportSize.current?.(measured);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
    };
  }, []);

  const token = size ? tokenSize(size) : 0; // הדמויות מוצגות רק אחרי מדידה
  const waitingAt = size ? waitingPoints(table.waiting.length, size) : [];
  const centerOf = (id: string): Point | undefined => {
    if (!size) return undefined;
    const placed = table.placed.find(p => p.id === id);
    if (placed) return toTablePoint(placed, size);
    return waitingAt[table.waiting.findIndex(f => f.id === id)];
  };
  const selected = table.placed.find(p => p.id === selectedId);
  const selectedCenter = selected && centerOf(selected.id);
  const dots =
    selectedCenter && size && draggingId === null
      ? DIRECTIONS.map(deg => ({
          deg,
          // ליד הקצה הנקודה נצמדת פנימה, כדי שכל שמונת הכיוונים יהיו בהישג יד
          at: keepInside(
            pointAt(selectedCenter, deg, token / 2 + RING_GAP),
            size,
            DOT_PAD
          ),
        }))
      : [];

  const turn = (id: string, deg: number) => update(t => turnFigure(t, id, deg));
  const tokenOf = (id: string) =>
    root.current?.querySelector<HTMLElement>(`[data-figure="${id}"]`);

  const local = (e: PointerEvent): Point => {
    const box = root.current!.getBoundingClientRect();
    const { clientLeft, clientTop } = root.current!; // המסגרת לא חלק מהשולחן
    return {
      x: e.clientX - box.left - clientLeft,
      y: e.clientY - box.top - clientTop,
    };
  };

  const commitDrag = (id: string) => {
    cancelAnimationFrame(frame.current);
    const pos = dragPos.current;
    dragPos.current = null;
    setDraggingId(null);
    // אם הדמות חזרה בדיוק למקומה, React לא יכתוב את המיקום שוב: כותבים אותו כאן
    const el = tokenOf(id);
    if (el && pos && size)
      el.style.transform = place(toTablePoint(pos, size), token);
    if (pos) update(t => moveFigure(t, id, pos));
  };

  const startTwist = () => {
    const [a, b] = Array.from(pointers.current.values());
    const g = gesture.current;
    let id: string | undefined;
    if (g?.type === "press" && g.moved && g.id) {
      id = g.id;
      commitDrag(id);
    } else {
      const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      id =
        selected?.id ??
        (size && nearestFigure(table, middle, size)?.id) ??
        undefined;
    }
    if (!id) {
      gesture.current = { type: "done" };
      return;
    }
    onSelect(id);
    gesture.current = {
      type: "twist",
      id,
      fingers: angleBetween(a, b),
      rotation: table.placed.find(p => p.id === id)?.rotation ?? 0,
    };
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    // אצבע שלישית (או כף יד) לא נספרת, ולכן גם לא עוצרת סיבוב כשהיא עוזבת
    if (e.button !== 0 || !size || pointers.current.size >= 2) return;
    const at = local(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, at);
    if (pointers.current.size === 2) return startTwist();
    const target = e.target as HTMLElement;
    if (target.closest("[data-dot]") && selected) {
      gesture.current = {
        type: "aim",
        start: at,
        id: selected.id,
        moved: false,
      };
      return;
    }
    const id = target.closest<HTMLElement>("[data-figure]")?.dataset.figure;
    const center = id ? centerOf(id) : undefined;
    gesture.current = {
      type: "press",
      start: at,
      id,
      grab: center ? { x: at.x - center.x, y: at.y - center.y } : at,
      moved: false,
    };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId) || !size) return;
    const at = local(e);
    pointers.current.set(e.pointerId, at);
    const g = gesture.current;
    if (!g || g.type === "done") return;
    if (g.type === "twist") {
      const [a, b] = Array.from(pointers.current.values());
      if (b) turn(g.id, g.rotation + angleBetween(a, b) - g.fingers);
      return;
    }
    if (!g.moved) {
      if (Math.hypot(at.x - g.start.x, at.y - g.start.y) < DRAG_START) return;
      g.moved = true;
      if (g.type === "press" && g.id) {
        setDraggingId(g.id);
        onSelect(g.id);
      }
    }
    if (g.type === "aim") {
      const center = centerOf(g.id);
      if (center) turn(g.id, angleBetween(center, at));
      return;
    }
    if (!g.id) return;
    const { id, grab } = g;
    // הלוך ושוב דרך המיקום היחסי: הדמות נעצרת בגבולות השולחן כבר בזמן הגרירה
    dragPos.current = toRelative({ x: at.x - grab.x, y: at.y - grab.y }, size);
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = tokenOf(id);
      if (el && dragPos.current)
        el.style.transform = place(toTablePoint(dragPos.current, size), token);
    });
  };

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    const at = local(e);
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    // אחרי סיבוב בשתי אצבעות, האצבע שנשארה לא מתחילה גרירה
    gesture.current = pointers.current.size > 0 ? { type: "done" } : null;
    if (!g || g.type === "done" || g.type === "twist") return;
    if (g.moved) {
      if (g.type === "press" && g.id) commitDrag(g.id);
      return;
    }
    if (e.type === "pointercancel") return;
    if (g.type === "aim") {
      const near = [...dots].sort(
        (p, q) =>
          Math.hypot(p.at.x - at.x, p.at.y - at.y) -
          Math.hypot(q.at.x - at.x, q.at.y - at.y)
      )[0];
      if (near) turn(g.id, near.deg);
    } else if (g.id) onSelect(g.id === selectedId ? null : g.id);
    else if (selectedId && size)
      update(t => moveFigure(t, selectedId, toRelative(at, size)));
  };

  const onKeyDown = (
    e: KeyboardEvent,
    figure: WaitingFigure | Placement,
    rotation: number | null
  ) => {
    if (e.key === "Escape") return onSelect(null);
    const step = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    }[e.key];
    if (!step || !size || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const [dx, dy] = step;
    onSelect(figure.id);
    if (e.shiftKey) {
      if (rotation !== null) turn(figure.id, rotation + (dx || dy) * GAZE_STEP);
      return;
    }
    const center = centerOf(figure.id);
    if (!center) return;
    const from = toRelative(center, size);
    update(t =>
      moveFigure(t, figure.id, {
        x: from.x + dx * KEY_STEP,
        y: from.y + dy * KEY_STEP,
      })
    );
  };

  // סדר קבוע ב-DOM: דמות שעוברת מההמתנה לשולחן לא מוחלפת, ולכן היא זזה ולא קופצת
  const figures = [
    ...table.placed.map(p => ({ figure: p, rotation: p.rotation })),
    ...table.waiting.map(f => ({ figure: f, rotation: null })),
  ].sort((a, b) => Number(a.figure.id.slice(1)) - Number(b.figure.id.slice(1)));
  const guideBottom =
    size && waitingAt.length
      ? size.height - Math.min(...waitingAt.map(p => p.y)) + token / 2
      : 0;

  return (
    <div
      ref={root}
      className="cst-board"
      style={size ? ({ "--tok": `${token}px` } as CSSProperties) : undefined}
      role="group"
      aria-label="השולחן"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      <div
        className="cst-board-guide"
        style={{
          bottom: guideBottom,
          opacity: table.placed.length || draggingId ? 0 : 1,
        }}
        aria-hidden={table.placed.length > 0}
      >
        <p>
          {guideLead && <strong>{guideLead}</strong>}
          {guide}
        </p>
      </div>
      {size && overlay?.({ size, token, centerOf, draggingId })}
      {dots.map(({ deg, at }) => (
        <i
          key={deg}
          data-dot
          className="cst-dot"
          data-on={selected?.rotation === deg || undefined}
          style={{ transform: place(at, 2 * DOT_PAD) }}
        />
      ))}
      {size &&
        figures.map(({ figure, rotation }) => (
          <FigureToken
            key={figure.id}
            figure={figure}
            rotation={rotation}
            at={centerOf(figure.id)!}
            size={token}
            selected={figure.id === selectedId}
            dragging={figure.id === draggingId}
            onToggle={() =>
              onSelect(figure.id === selectedId ? null : figure.id)
            }
            onKeyDown={e => onKeyDown(e, figure, rotation)}
            figureView={figureView}
          />
        ))}
      <p id="cst-board-keys" className="sr-only">
        מקשי החצים מזיזים את הדמות. Shift עם חץ ימינה או שמאלה מסובב אותה.
      </p>
      <p className="sr-only" role="status">
        {selected &&
          `${figureView ? figureView(selected).name : figureName(selected)}, החץ ${gazeWords(selected.rotation)}`}
      </p>
    </div>
  );
}

function FigureToken({
  figure,
  rotation,
  at,
  size,
  selected,
  dragging,
  onToggle,
  onKeyDown,
  figureView,
}: {
  figure: WaitingFigure;
  rotation: number | null;
  at: Point;
  size: number;
  selected: boolean;
  dragging: boolean;
  onToggle: () => void;
  onKeyDown: (e: KeyboardEvent) => void;
  figureView?: (figure: WaitingFigure) => { name: string; kind: string };
}) {
  const card = getCard(figure.cardId);
  // זווית רציפה: מ-315 ל-0 החץ ממשיך קדימה ולא מסתובב אחורה
  const shown = useRef(rotation ?? 0);
  shown.current = shortestTurn(shown.current, rotation ?? 0);
  const view = figureView?.(figure);
  const name = view ? view.name : figureName(figure);

  return (
    <button
      type="button"
      className="cst-figure"
      data-figure={figure.id}
      data-kind={view?.kind}
      data-waiting={rotation === null || undefined}
      data-dragging={dragging || undefined}
      aria-pressed={selected}
      aria-label={
        rotation === null
          ? `${name}, עוד לא על השולחן`
          : `${name}, החץ ${gazeWords(rotation)}`
      }
      aria-describedby="cst-board-keys"
      style={{ transform: place(at, size) }}
      // מגע ועכבר מטופלים בשולחן; כאן רק לחיצה מהמקלדת או מקורא מסך
      onClick={e => {
        if (e.detail === 0) onToggle();
      }}
      onKeyDown={onKeyDown}
    >
      <b style={{ transform: `rotate(${shown.current}deg)` }} />
      {!view && card?.image && card.focus && (
        <i
          style={{
            backgroundImage: `url(${card.image})`,
            ...focusBackground(card.focus),
          }}
        />
      )}
      <span>{name}</span>
    </button>
  );
}
