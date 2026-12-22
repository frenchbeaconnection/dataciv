import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, buildWorld, createGame, endTurn, evaluate, score, type GameState, type WorldData } from '../src';

const data = JSON.parse(readFileSync(new URL('../../../data/world.json', import.meta.url), 'utf8')) as WorldData;
const world = buildWorld(data);

function play(seed: number, turns: number, player = '76'): GameState {
  const state = createGame(world, { player, seed });
  for (let i = 0; i < turns; i++) endTurn(state, world, { autoplay: true });
  return state;
}

describe('monde', () => {
  it('relie chaque case à ses voisines', () => {
    expect(world.size).toBe(data.tiles.q.length);
    let links = 0;
    for (let i = 0; i < world.neighbors.length; i++) if (world.neighbors[i] >= 0) links++;
    expect(links / world.size).toBeGreaterThan(5);
  });
});

describe('partie', () => {
  it('démarre avec des rendements cohérents', () => {
    const state = createGame(world, { player: '11', seed: 1 });
    const { reports } = evaluate(state, world);
    const paris = reports[0];
    expect(state.cities[0].nom).toBe('Paris');
    expect(paris.yields.gold).toBeGreaterThan(paris.yields.food / 10);
    for (const r of reports) for (const v of Object.values(r.yields)) expect(Number.isFinite(v)).toBe(true);
    expect(Object.keys(state.factions)).toHaveLength(13);
  });

  it('est déterministe pour une même graine', () => {
    const a = play(42, 15);
    const b = play(42, 15);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('refuse les actions invalides', () => {
    const state = createGame(world, { player: '76', seed: 3 });
    expect(applyAction(state, world, '76', { type: 'research', tech: 'fusion' })).toBeTruthy();
    expect(applyAction(state, world, '76', { type: 'research', tech: 'fibre' })).toBeNull();
    const toulouse = state.cities.find((c) => c.nom === 'Toulouse')!;
    expect(applyAction(state, world, '76', { type: 'produce', city: toulouse.id, item: 'b:epr2' })).toBe('Technologie requise');
    expect(applyAction(state, world, '76', { type: 'produce', city: toulouse.id, item: 'b:parc_solaire' })).toBeNull();
  });

  it('va au bout de 200 tours avec un vainqueur', () => {
    const state = play(7, 200);
    expect(state.winner).not.toBeNull();
    for (const c of state.cities) {
      expect(Number.isFinite(c.pop)).toBe(true);
      expect(Number.isFinite(c.stability)).toBe(true);
    }
    for (const code of Object.keys(state.factions)) expect(Number.isFinite(score(state, world, code))).toBe(true);
  }, 120_000);
});
