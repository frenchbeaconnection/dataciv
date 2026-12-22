/// <reference lib="webworker" />
import { applyAction, buildWorld, createGame, endTurn, evaluate, type GameState, type World } from '@dataciv/engine';
import type { Request, Response, Snapshot } from './protocol';

let world: World | null = null;
let state: GameState | null = null;

function snapshot(): Snapshot {
  const { reports } = evaluate(state!, world!);
  return { state: state!, reports };
}

function handle(req: Request): Omit<Response, 'id'> {
  if (req.type === 'init') {
    world = buildWorld(req.data);
    return {};
  }
  if (!world) return { error: 'Monde non chargé' };
  switch (req.type) {
    case 'new':
      state = createGame(world, { player: req.player, seed: req.seed });
      return { snapshot: snapshot() };
    case 'load':
      state = req.state;
      return { snapshot: snapshot() };
    case 'act': {
      if (!state) return { error: 'Aucune partie' };
      const error = applyAction(state, world, state.player, req.action);
      return { error, snapshot: snapshot() };
    }
    case 'endTurn':
      if (!state) return { error: 'Aucune partie' };
      endTurn(state, world, { autoplay: req.autoplay });
      return { snapshot: snapshot() };
  }
}

self.onmessage = (e: MessageEvent<Request & { id: number }>) => {
  const { id, ...req } = e.data;
  let res: Response;
  try {
    res = { id, ...handle(req as Request) };
  } catch (err) {
    res = { id, error: err instanceof Error ? err.message : String(err) };
  }
  self.postMessage(res);
};
