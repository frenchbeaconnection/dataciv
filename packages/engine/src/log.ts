import type { Cause, EventKind, GameState } from './types';

const MAX_LOG = 1500;

/** Journal d'événements : chaque changement notable y est écrit avec ses causes. */
export function record(
  state: GameState,
  kind: EventKind,
  faction: string | null,
  message: string,
  extra: { city?: number; tile?: number; causes?: Cause[] } = {},
): void {
  state.log.push({ id: state.nextEventId++, turn: state.turn, kind, faction, message, ...extra });
  if (state.log.length > MAX_LOG) state.log.splice(0, state.log.length - MAX_LOG);
}

export function formatNumber(n: number, digits = 0): string {
  return n.toLocaleString('fr-FR', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export function turnLabel(turn: number): string {
  const year = 2025 + Math.floor(turn / 4);
  return `T${(turn % 4) + 1} ${year}`;
}
