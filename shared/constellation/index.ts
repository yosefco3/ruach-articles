import { FIGURES } from "./cards/figures";
import type { ConstellationCard } from "./types";

export * from "./types";
export * from "./draw";
export { FIGURES };

export const ALL_CARDS: readonly ConstellationCard[] = [...FIGURES];

const byId = new Map(ALL_CARDS.map(c => [c.id, c]));

export function getCard(id: string): ConstellationCard | undefined {
  return byId.get(id);
}
