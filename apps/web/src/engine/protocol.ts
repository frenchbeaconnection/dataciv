import type { Action, CityReport, GameState, WorldData } from '@dataciv/engine';

export interface Snapshot {
  state: GameState;
  reports: CityReport[];
}

export type Request =
  | { type: 'init'; data: WorldData }
  | { type: 'new'; player: string; seed?: number }
  | { type: 'load'; state: GameState }
  | { type: 'act'; action: Action }
  | { type: 'endTurn'; autoplay?: boolean };

export interface Response {
  id: number;
  snapshot?: Snapshot;
  error?: string | null;
}
