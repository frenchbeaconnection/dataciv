import { LUXURIES } from '../content/rules';
import type { TurnContext } from '../context';
import { record } from '../log';
import { capitalOf } from '../modifiers';
import { random } from '../rng';
import { YIELD_KEYS, type GameState } from '../types';
import { neighborsOf, type World } from '../world';

export function expansionCost(tiles: number): number {
  return Math.round(25 + 8 * tiles ** 1.15);
}

function tileValue(state: GameState, world: World, tile: number, faction: string, ctx: TurnContext): number {
  const t = world.data.tiles;
  let v = 0;
  for (const k of YIELD_KEYS) v += t[k][tile];
  if (world.wondersByTile.has(tile)) v += 8;
  if (LUXURIES[t.ressource[tile]] && !ctx.luxuries[faction].includes(t.ressource[tile])) v += 4;
  if (t.energie_mw[tile] > 100) v += 2;
  if (state.tileControl[tile] !== faction) v -= 1.5;
  return v;
}

/** Contrôle territorial : la culture accumulée étend les frontières ; une ville en révolte peut faire sécession. */
export function runTerritory(state: GameState, world: World, ctx: TurnContext): void {
  state.cities.forEach((city, id) => {
    const owned = ctx.tilesByCity[id];
    const cost = expansionCost(owned.length);
    if (city.cultureStock < cost) return;
    let best = -1;
    let bestValue = -Infinity;
    for (const tile of owned) {
      for (const n of neighborsOf(world, tile)) {
        if (state.tileOwner[n] >= 0) continue;
        const v = tileValue(state, world, n, city.faction, ctx);
        if (v > bestValue) {
          bestValue = v;
          best = n;
        }
      }
    }
    if (best < 0) return;
    city.cultureStock -= cost;
    const previous = state.tileControl[best];
    state.tileOwner[best] = id;
    state.tileControl[best] = city.faction;
    owned.push(best);
    const wonders = world.wondersByTile.get(best);
    if (previous !== city.faction) {
      const pf = state.factions[previous];
      if (pf) {
        pf.relations[city.faction] = (pf.relations[city.faction] ?? 0) - 4;
        record(state, 'territoire', city.faction, `${city.nom} étend son influence sur une case de ${pf.nom}`, { city: id, tile: best });
      }
    }
    if (wonders) {
      record(state, 'territoire', city.faction, `${city.nom} intègre la merveille ${wonders.map((w) => w.nom).join(', ')}`, { city: id, tile: best });
    }
  });

  state.cities.forEach((city, id) => {
    if (city.stability >= 18) return;
    const capital = capitalOf(state, city.faction);
    if (!capital || capital.id === id) return;
    const pressure: Record<string, number> = {};
    for (const tile of ctx.tilesByCity[id]) {
      for (const n of neighborsOf(world, tile)) {
        const other = state.tileControl[n];
        if (other && other !== city.faction && !state.factions[other].eliminated) {
          pressure[other] = (pressure[other] ?? 0) + state.factions[other].cultureTotal;
        }
      }
    }
    const candidates = Object.entries(pressure).sort((a, b) => b[1] - a[1]);
    if (!candidates.length) return;
    const chance = 0.04 * ((18 - city.stability) / 18);
    if (random(state) > chance) return;
    const [to] = candidates[0];
    const from = city.faction;
    transferCity(state, ctx, id, to);
    record(state, 'territoire', null, `${city.nom} fait sécession de ${state.factions[from].nom} et rejoint ${state.factions[to].nom}`, {
      city: id,
      causes: [{ label: 'Stabilité', value: Math.round(city.stability) }],
    });
  });

  for (const f of Object.values(state.factions)) {
    if (!f.eliminated && !state.cities.some((c) => c.faction === f.code)) {
      f.eliminated = true;
      record(state, 'territoire', f.code, `${f.nom} n'a plus aucune ville et quitte la partie`);
    }
  }
}

export function transferCity(state: GameState, ctx: TurnContext | null, id: number, to: string): void {
  const city = state.cities[id];
  city.faction = to;
  city.stability = 45;
  city.queue = null;
  state.tileOwner.forEach((owner, tile) => {
    if (owner === id) state.tileControl[tile] = to;
  });
  state.tradeRoutes = state.tradeRoutes.filter((r) => r.from !== id);
  if (ctx) ctx.tilesByCity[id] = ctx.tilesByCity[id] ?? [];
}

/** Brouillard de guerre : le joueur voit son territoire, ses abords et ceux de ses partenaires. */
export function updateVisibility(state: GameState, world: World): void {
  const player = state.factions[state.player];
  const partners = new Set(Object.entries(player.accords).filter(([, a]) => a.length).map(([c]) => c));
  partners.add(state.player);
  let frontier: number[] = [];
  state.tileControl.forEach((code, tile) => {
    if (partners.has(code)) {
      state.explored[tile] = true;
      frontier.push(tile);
    }
  });
  for (let step = 0; step < 2; step++) {
    const next: number[] = [];
    for (const tile of frontier) {
      for (const n of neighborsOf(world, tile)) {
        if (!state.explored[n]) {
          state.explored[n] = true;
          next.push(n);
        }
      }
    }
    frontier = next;
  }
}
