import { record } from '../log';
import type { AccordType, FactionState, GameState } from '../types';

export const ACCORD_LABELS: Record<AccordType, string> = {
  energie: 'Accord énergétique',
  commerce: 'Accord commercial',
  recherche: 'Programme de recherche commun',
};

export const INFLUENCE_COST = 12;

/** Utilité d'un accord pour la faction qui le reçoit : si positive, l'IA accepte. */
export function accordUtility(state: GameState, from: string, to: string, type: AccordType): number {
  const a = state.factions[from];
  const b = state.factions[to];
  let u = (b.relations[from] ?? 0) / 10;
  if (b.embargoes.includes(from)) return -100;
  if (type === 'energie') u += b.energy.balance < 0 ? 4 : a.energy.balance < 0 ? 1 : 2;
  if (type === 'commerce') u += 2 + (b.personality.gold ?? 1);
  if (type === 'recherche') {
    const gap = a.techs.length - b.techs.length;
    u += 1 + gap * 0.8 + (b.personality.science ?? 1);
  }
  const leader = scoreLeader(state);
  if (leader === from && !a.isPlayer) u -= 1;
  if (leader === from && a.isPlayer) u -= 3;
  return u;
}

function scoreLeader(state: GameState): string | null {
  let best: string | null = null;
  let bestScore = -Infinity;
  for (const f of Object.values(state.factions)) {
    const s = f.history.at(-1)?.score ?? 0;
    if (!f.eliminated && s > bestScore) {
      bestScore = s;
      best = f.code;
    }
  }
  return best;
}

export function proposeAccord(state: GameState, from: string, to: string, type: AccordType): boolean {
  const a = state.factions[from];
  const b = state.factions[to];
  if (a.accords[to]?.includes(type)) return false;
  const u = accordUtility(state, from, to, type);
  if (b.isPlayer) {
    if (!state.proposals.some((p) => p.from === from && p.type === type)) {
      state.proposals.push({ id: state.nextEventId, from, type, turn: state.turn });
      record(state, 'diplomatie', from, `${a.nom} vous propose : ${ACCORD_LABELS[type]}`);
    }
    return false;
  }
  const accepted = u > 0;
  if (accepted) signAccord(a, b, type);
  if (a.isPlayer || b.isPlayer) {
    record(state, 'diplomatie', from, `${b.nom} ${accepted ? 'accepte' : 'refuse'} : ${ACCORD_LABELS[type]} avec ${a.nom}`, {
      causes: [{ label: 'Intérêt estimé', value: Math.round(u * 10) / 10 }, { label: 'Relations', value: Math.round(b.relations[from] ?? 0) }],
    });
  }
  return accepted;
}

export function signAccord(a: FactionState, b: FactionState, type: AccordType): void {
  (a.accords[b.code] ??= []).push(type);
  (b.accords[a.code] ??= []).push(type);
  a.relations[b.code] = Math.min(100, (a.relations[b.code] ?? 0) + 10);
  b.relations[a.code] = Math.min(100, (b.relations[a.code] ?? 0) + 10);
}

export function toggleEmbargo(state: GameState, from: string, to: string): void {
  const a = state.factions[from];
  const b = state.factions[to];
  if (a.embargoes.includes(to)) {
    a.embargoes = a.embargoes.filter((c) => c !== to);
    record(state, 'diplomatie', from, `${a.nom} lève l'embargo contre ${b.nom}`);
    return;
  }
  a.embargoes.push(to);
  a.accords[to] = [];
  b.accords[from] = [];
  b.relations[from] = (b.relations[from] ?? 0) - 30;
  record(state, 'diplomatie', from, `${a.nom} décrète un embargo contre ${b.nom}`);
}

export function influenceCampaign(state: GameState, from: string, cityId: number): string | null {
  const f = state.factions[from];
  const city = state.cities[cityId];
  if (!city || city.faction === from) return 'Ville invalide';
  if (f.politicalCapital < INFLUENCE_COST) return 'Capital politique insuffisant';
  f.politicalCapital -= INFLUENCE_COST;
  city.stability -= 10;
  const target = state.factions[city.faction];
  target.relations[from] = (target.relations[from] ?? 0) - 15;
  record(state, 'diplomatie', from, `Campagne d'influence de ${f.nom} à ${city.nom} : stabilité −10`, { city: cityId });
  return null;
}

/** Les relations reviennent lentement vers la neutralité ; accords et embargos les tirent. */
export function runDiplomacy(state: GameState): void {
  state.proposals = state.proposals.filter((p) => state.turn - p.turn < 8);
  for (const a of Object.values(state.factions)) {
    for (const code of Object.keys(a.relations)) {
      const accords = a.accords[code]?.length ?? 0;
      let r = a.relations[code];
      r += (10 - r) * 0.02 + accords * 0.4 - (a.embargoes.includes(code) ? 1.5 : 0);
      a.relations[code] = Math.max(-100, Math.min(100, r));
    }
    for (const [code, list] of Object.entries(a.accords)) {
      if (list.includes('recherche')) {
        a.researchProgress += 2 + state.factions[code].techs.length * 0.3;
      }
    }
  }
  for (const route of state.tradeRoutes) {
    const a = state.factions[state.cities[route.from].faction];
    const b = state.cities[route.to].faction;
    if (a.code !== b) {
      a.relations[b] = Math.min(100, (a.relations[b] ?? 0) + 0.3);
      state.factions[b].relations[a.code] = Math.min(100, (state.factions[b].relations[a.code] ?? 0) + 0.3);
    }
  }
}
