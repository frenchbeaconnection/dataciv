import { CULTURE_VICTORY_MIN_TURN, CULTURE_VICTORY_SHARE, SCIENCE_VICTORY_PROJECT } from '../content/rules';
import { TECHS } from '../content/techs';
import { record } from '../log';
import type { Cause, GameState } from '../types';
import type { World } from '../world';

export function scoreBreakdown(state: GameState, world: World, code: string): Cause[] {
  const f = state.factions[code];
  const cities = state.cities.filter((c) => c.faction === code);
  const pop = cities.reduce((s, c) => s + c.pop, 0);
  const ids = new Set(cities.map((c) => c.id));
  const wonders = world.data.merveilles.filter((w) => ids.has(state.tileOwner[w.tile])).length;
  const stability = cities.length ? cities.reduce((s, c) => s + c.stability, 0) / cities.length : 0;
  const mega = Object.values(state.megaprojects).filter((id) => ids.has(id)).length;
  return [
    { label: 'Population (1 pt / 100 000 hab.)', value: Math.round(pop / 100000) },
    { label: 'Technologies (12 pts chacune)', value: f.techs.length * 12 },
    { label: 'Merveilles (15 pts chacune)', value: wonders * 15 },
    { label: 'Grands projets (40 pts chacun)', value: mega * 40 },
    { label: 'Culture accumulée (1 pt / 40)', value: Math.round(f.cultureTotal / 40) },
    { label: 'Stabilité moyenne', value: Math.round(stability / 2) },
    { label: 'Finances (trésor − dette) / 200', value: Math.round((f.treasury - f.debt) / 200) },
  ];
}

export function score(state: GameState, world: World, code: string): number {
  return scoreBreakdown(state, world, code).reduce((s, c) => s + c.value, 0);
}

export function cultureShare(state: GameState, code: string): number {
  const total = Object.values(state.factions).reduce((s, f) => s + f.cultureTotal, 0);
  return total ? state.factions[code].cultureTotal / total : 0;
}

/** Victoires : scientifique (ITER), culturelle (part de la culture française), score au dernier tour. */
export function runVictory(state: GameState, world: World): void {
  for (const f of Object.values(state.factions)) {
    if (f.eliminated) continue;
    const cities = state.cities.filter((c) => c.faction === f.code);
    f.history.push({
      turn: state.turn,
      score: score(state, world, f.code),
      pop: Math.round(cities.reduce((s, c) => s + c.pop, 0)),
      gold: Math.round(f.treasury - f.debt),
      science: Math.round(cities.reduce((s, c) => s + c.yields.science, 0)),
      culture: Math.round(f.cultureTotal),
    });
    if (f.history.length > 220) f.history.shift();
  }
  if (state.winner) return;

  const iter = state.megaprojects[SCIENCE_VICTORY_PROJECT];
  if (iter !== undefined) {
    const code = state.cities[iter].faction;
    if (state.factions[code].techs.length >= TECHS.length) state.winner = { faction: code, type: 'science' };
  }
  if (!state.winner && state.turn >= CULTURE_VICTORY_MIN_TURN) {
    for (const f of Object.values(state.factions)) {
      if (!f.eliminated && cultureShare(state, f.code) >= CULTURE_VICTORY_SHARE) state.winner = { faction: f.code, type: 'culture' };
    }
  }
  if (!state.winner && state.turn >= state.maxTurns - 1) {
    const best = Object.values(state.factions).filter((f) => !f.eliminated).sort((a, b) => score(state, world, b.code) - score(state, world, a.code))[0];
    state.winner = { faction: best.code, type: 'score' };
  }
  if (!state.winner && state.factions[state.player].eliminated) {
    const best = Object.values(state.factions).filter((f) => !f.eliminated).sort((a, b) => score(state, world, b.code) - score(state, world, a.code))[0];
    state.winner = { faction: best.code, type: 'score' };
  }
  if (state.winner) {
    const labels = { science: 'scientifique', culture: 'culturelle', score: 'aux points' };
    record(state, 'victoire', state.winner.faction, `Victoire ${labels[state.winner.type]} de ${state.factions[state.winner.faction].nom} !`);
  }
}
