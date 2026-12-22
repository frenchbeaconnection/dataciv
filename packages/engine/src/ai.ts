import { availableTechs, applyAction, buyCost } from './actions';
import { BUILDINGS } from './content/buildings';
import type { Effects } from './content/effects';
import { POLICIES } from './content/policies';
import { RISK_KEYS } from './types';
import { TECH_BY_ID } from './content/techs';
import type { TurnContext } from './context';
import { factionCities, policySlots } from './modifiers';
import { random } from './rng';
import { accordUtility, INFLUENCE_COST } from './systems/diplomacy';
import { canBuild, itemCost } from './systems/production';
import { routeAllowed, routeCapacity, routeGold } from './systems/trade';
import type { AccordType, CityState, FactionState, GameState } from './types';
import type { World } from './world';

const CANDIDATE_DISTRICTS = ['campus', 'numerique', 'culture', 'commerce', 'tourisme', 'sante', 'energie', 'logistique', 'finance'];
const FUSION_PATH = new Set(['renouvelables', 'stockage', 'epr2', 'smr', 'fibre', 'cloud', 'ia', 'supercalcul', 'fusion']);

interface Needs {
  energy: number;
  stability: number;
  money: number;
  w: Record<string, number>;
}

function needs(state: GameState, f: FactionState): Needs {
  const cities = factionCities(state, f.code);
  const avgStab = cities.reduce((s, c) => s + c.stability, 0) / Math.max(1, cities.length);
  const net = f.lastIncome.reduce((s, c) => s + c.value, 0);
  const money = f.debt > 0 || net < 0 ? 3 : net < 20 ? 1.5 : 1;
  return {
    energy: f.energy.balance < 0 ? 3 : f.energy.balance < f.energy.demand * 0.1 ? 1 : 0.2,
    stability: avgStab < 40 ? 2.5 : avgStab < 55 ? 1.2 : 0.4,
    money,
    w: { ...f.personality, gold: (f.personality.gold ?? 1) * money },
  };
}

/** Valeur d'un ensemble d'effets pour une faction, pondérée par sa personnalité et ses besoins. */
function effectValue(e: Effects, n: Needs, city?: CityState, world?: World): number {
  let v = 0;
  for (const [k, x] of Object.entries(e.flat ?? {})) v += x * (n.w[k] ?? 1);
  for (const [k, x] of Object.entries(e.pct ?? {})) v += x * 40 * (n.w[k] ?? 1);
  v += (e.stability ?? 0) * 0.6 * n.stability;
  v += (((e.powerMw ?? 0) * (e.powerCf ?? 0.3)) / 40) * n.energy * (n.w.energy ?? 1);
  v -= ((e.energyDemandMw ?? 0) / 60) * n.energy;
  v += (e.attractiveness ?? 0) * 0.3 + (e.tradeRoutes ?? 0) * 3 + (e.districtPct ?? 0) * 10;
  v += (e.renewablePct ?? 0) * 8 * n.energy + (e.nuclearPct ?? 0) * 20 * n.energy;
  v -= (e.energyDemandPct ?? 0) * 30 * n.energy;
  v -= (e.emissionsPct ?? 0) * 6;
  v += ((e.goldPerTurn ?? 0) * 0.5 - (e.upkeepPct ?? 0) * 8) * n.money;
  if (city && world && e.mitigation) {
    const tile = world.cityData[city.id].tile;
    for (const k of RISK_KEYS) v += (e.mitigation[k] ?? 0) * Math.min(6, world.risk[k][tile]) * 1.2;
  }
  return v;
}

function chooseProduction(state: GameState, world: World, city: CityState, n: Needs): string | null {
  let best: string | null = null;
  let bestScore = -Infinity;
  const consider = (item: string, value: number) => {
    if (canBuild(state, world, city, item)) return;
    const s = (value / Math.max(40, itemCost(city, item))) * 100 * (0.9 + random(state) * 0.2);
    if (s > bestScore) {
      bestScore = s;
      best = item;
    }
  };
  for (const b of BUILDINGS) {
    if (b.kind === 'projet') continue;
    let value = effectValue(b.effects, n, city, world) - b.upkeep * 0.8 * n.money;
    if (b.kind === 'grand-projet') value = b.id === 'iter' ? 2000 : 60;
    consider(`b:${b.id}`, value);
  }
  for (const d of city.districts) {
    const y = world.data.districts[d.id].rendement;
    consider(`d:${d.id}`, 3 * (n.w[y] ?? 1) - n.money);
  }
  for (const id of CANDIDATE_DISTRICTS) {
    if (city.districts.some((d) => d.id === id)) continue;
    const y = world.data.districts[id].rendement;
    consider(`d:${id}`, 3 * (n.w[y] ?? 1) - 1.2 * n.money);
  }
  const f = state.factions[city.faction];
  if (n.money >= 3 && f.treasury < 100 && random(state) < 0.5) return 'b:exportations';
  if (bestScore < 2) {
    const top = (['culture', 'science', 'gold'] as const).reduce((a, b) => ((n.w[b] ?? 1) > (n.w[a] ?? 1) ? b : a));
    return top === 'culture' ? 'b:festival' : top === 'science' ? 'b:recherche' : 'b:exportations';
  }
  return best;
}

function chooseResearch(state: GameState, f: FactionState, n: Needs): string | null {
  const options = availableTechs(state, f.code);
  if (!options.length) return null;
  const branchWeight: Record<string, number> = {
    energie: (n.w.energy ?? 1) * (0.6 + n.energy * 0.5),
    numerique: n.w.science ?? 1,
    environnement: ((n.w.food ?? 1) + 0.3 * state.climate.warming) * 0.8,
    societe: ((n.w.production ?? 1) + (n.w.gold ?? 1)) / 2,
  };
  let best = options[0];
  let bestScore = -Infinity;
  for (const id of options) {
    const t = TECH_BY_ID[id];
    let s = branchWeight[t.branche] / Math.sqrt(t.tier) + random(state) * 0.3;
    if (state.turn > 90 && FUSION_PATH.has(id)) s += 1.5;
    if (s > bestScore) {
      bestScore = s;
      best = id;
    }
  }
  return best;
}

function choosePolicies(f: FactionState, n: Needs): string[] {
  const scored = POLICIES.filter((p) => !p.tech || f.techs.includes(p.tech))
    .map((p) => ({ id: p.id, s: effectValue(p.effects, n) + (f.policies.includes(p.id) ? 2 : 0) }))
    .sort((a, b) => b.s - a.s);
  return scored.slice(0, policySlots(f)).filter((p) => p.s > 0).map((p) => p.id);
}

function planRoutes(state: GameState, world: World, ctx: TurnContext, f: FactionState): void {
  const capacity = routeCapacity(state, ctx, f.code);
  const mine = state.tradeRoutes.filter((r) => r.faction === f.code);
  if (mine.length >= capacity) return;
  const origins = factionCities(state, f.code).sort((a, b) => b.pop - a.pop).slice(0, 6);
  const targets = [...state.cities].sort((a, b) => b.pop - a.pop).slice(0, 80);
  let best: { from: number; to: number; g: number } | null = null;
  for (const o of origins) {
    if (mine.filter((r) => r.from === o.id).length >= 2) continue;
    for (const d of targets) {
      if (routeAllowed(state, world, o.id, d.id)) continue;
      if ((f.relations[d.faction] ?? 0) < -20) continue;
      const g = routeGold(state, world, o.id, d.id).origin;
      if (!best || g > best.g) best = { from: o.id, to: d.id, g };
    }
  }
  if (best) applyAction(state, world, f.code, { type: 'route', from: best.from, to: best.to });
}

function diplomacy(state: GameState, world: World, f: FactionState): void {
  if ((state.turn + f.code.charCodeAt(1)) % 6 !== 0) return;
  const others = Object.values(state.factions).filter((o) => o.code !== f.code && !o.eliminated);
  const types: AccordType[] = ['energie', 'commerce', 'recherche'];
  let best: { to: string; type: AccordType; u: number } | null = null;
  for (const o of others) {
    if ((f.relations[o.code] ?? 0) < 20 || f.embargoes.includes(o.code)) continue;
    for (const type of types) {
      if (f.accords[o.code]?.includes(type)) continue;
      const u = accordUtility(state, f.code, o.code, type) + (type === 'energie' && f.energy.balance < 0 ? 2 : 0);
      if (!best || u > best.u) best = { to: o.code, type, u };
    }
  }
  if (best && best.u > 0) applyAction(state, world, f.code, { type: 'accord', to: best.to, accord: best.type });

  for (const o of others) {
    const rel = f.relations[o.code] ?? 0;
    if (rel < -45 && !f.embargoes.includes(o.code)) applyAction(state, world, f.code, { type: 'embargo', to: o.code });
    else if (rel > -10 && f.embargoes.includes(o.code)) applyAction(state, world, f.code, { type: 'embargo', to: o.code });
  }
  if (f.politicalCapital > INFLUENCE_COST * 3) {
    const target = state.cities.find((c) => c.faction !== f.code && c.stability < 30 && (f.relations[c.faction] ?? 0) < 0);
    if (target) applyAction(state, world, f.code, { type: 'influence', city: target.id });
  }
}

/** Tour d'une région pilotée par l'IA : choix par fonction d'utilité. */
export function runAi(state: GameState, world: World, ctx: TurnContext, code: string): void {
  const f = state.factions[code];
  const n = needs(state, f);
  if (!f.research) {
    const tech = chooseResearch(state, f, n);
    if (tech) f.research = tech;
  }
  const cities = factionCities(state, code);
  const avgStab = cities.reduce((s, c) => s + c.stability, 0) / Math.max(1, cities.length);
  f.taxRate = avgStab < 38 ? 0.35 : f.debt > 0 || f.treasury < 40 ? 0.65 : avgStab > 65 ? 0.6 : 0.5;
  if (f.debt > 0 && f.treasury > 100) applyAction(state, world, code, { type: 'repay', amount: f.treasury - 80 });

  if (state.turn % 12 === 0 || f.policies.length < policySlots(f)) {
    const wanted = choosePolicies(f, n);
    if (wanted.join() !== f.policies.join()) applyAction(state, world, code, { type: 'policies', policies: wanted });
  }

  for (const city of cities) {
    if (!city.queue || city.queue === 'b:festival' || city.queue === 'b:recherche' || city.queue === 'b:exportations') {
      if (!city.queue || state.turn % 4 === 0) city.queue = chooseProduction(state, world, city, n);
    }
  }
  const reserve = 150 + cities.length * 5;
  for (const city of [...cities].sort((a, b) => b.pop - a.pop)) {
    if (f.treasury < reserve) break;
    if (city.queue && buyCost(state, city.id) < f.treasury - reserve) applyAction(state, world, code, { type: 'buy', city: city.id });
  }
  planRoutes(state, world, ctx, f);
  diplomacy(state, world, f);
}
