import type { GameState } from './types';

/** Générateur mulberry32 dont l'état vit dans `GameState.rng` : une même graine rejoue la même partie. */
export function random(state: GameState): number {
  let t = (state.rng = (state.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randomInt(state: GameState, max: number): number {
  return Math.floor(random(state) * max);
}

export function pick<T>(state: GameState, items: T[]): T {
  return items[randomInt(state, items.length)];
}
