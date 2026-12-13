import { FIGURES } from "./cards/figures";
import { MOVEMENTS } from "./cards/movements";
import { RESOURCES } from "./cards/resources";
import { SENTENCES } from "./cards/sentences";
import { SPREADS } from "./spreads";
import type { ConstellationCard, Spread } from "./types";

export * from "./types";
export * from "./visibility";
export * from "./draw";
export * from "./table";
export * from "./describe";
export * from "./facts";
export * from "./interpretation";
export * from "./session";
export { FIGURES, MOVEMENTS, RESOURCES, SENTENCES, SPREADS };

export const ALL_CARDS: readonly ConstellationCard[] = [
  ...FIGURES,
  ...MOVEMENTS,
  ...RESOURCES,
  ...SENTENCES,
];

const byId = new Map(ALL_CARDS.map(c => [c.id, c]));

export function getCard(id: string): ConstellationCard | undefined {
  return byId.get(id);
}

export function getSpread(id: string): Spread | undefined {
  return SPREADS.find(s => s.id === id);
}
