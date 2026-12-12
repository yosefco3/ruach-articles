import type { CSSProperties } from "react";
import { getCard } from "@shared/constellation";
import type { Scene } from "./content";
import { focusBackground } from "./model";

/**
 * השולחן להדגמה (לא אינטראקטיבי). `figures` קבוע לאורך המסכים, כדי שהדמויות יזוזו
 * בין הסצנות במקום להתחלף; דמות שאינה בסצנה נעלמת במקומה.
 * המיקום מחושב ב-CSS ביחידות של השולחן (cqw/cqh), ולכן הוא נכון גם ב-SSR.
 */
export function DemoTable({
  figures,
  scene,
}: {
  figures: readonly string[];
  scene: Scene;
}) {
  return (
    <div className="cst-table" role="img" aria-label={scene.alt}>
      {figures.map(id => {
        const card = getCard(id);
        if (!card?.focus) return null;
        const p = scene.placements.find(pl => pl.cardId === id);
        const style = {
          "--x": p?.x ?? 0.5,
          "--y": p?.y ?? 0.1,
          "--gaze": `${p?.rotation ?? 180}deg`,
          opacity: p ? 1 : 0,
        } as CSSProperties;
        return (
          <div key={id} className="cst-token" style={style}>
            <b />
            <i
              style={{
                backgroundImage: `url(${card.image})`,
                ...focusBackground(card.focus),
              }}
            />
            <span>{card.title}</span>
          </div>
        );
      })}
    </div>
  );
}
