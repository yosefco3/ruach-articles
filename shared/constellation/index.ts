import { FIGURES } from "./cards/figures";
import { MOVEMENTS } from "./cards/movements";
import type { ConstellationCard } from "./types";

export * from "./types";
export * from "./draw";
export { FIGURES, MOVEMENTS };

export const ALL_CARDS: readonly ConstellationCard[] = [
  ...FIGURES,
  ...MOVEMENTS,
];

const byId = new Map(ALL_CARDS.map(c => [c.id, c]));

export function getCard(id: string): ConstellationCard | undefined {
  return byId.get(id);
}
