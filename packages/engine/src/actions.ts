import { BUILDING_BY_ID } from './content/buildings';
import { POLICY_BY_ID, POLICY_CHANGE_COST } from './content/policies';
import { TECH_BY_ID } from './content/techs';
import { buildContext } from './context';
import { record } from './log';
import { policySlots } from './modifiers';
import { influenceCampaign, proposeAccord, signAccord, toggleEmbargo } from './systems/diplomacy';
import { canBuild, itemCost } from './systems/production';
import { routeAllowed, routeCapacity } from './systems/trade';
import type { AccordType, GameState } from './types';
import type { World } from './world';

export type Action =
  | { type: 'research'; tech: string }
  | { type: 'produce'; city: number; item: string | null }
  | { type: 'buy'; city: number }
  | { type: 'tax'; rate: number }
  | { type: 'policies'; policies: string[] }
  | { type: 'route'; from: number; to: number }
  | { type: 'cancelRoute'; id: number }
  | { type: 'accord'; to: string; accord: AccordType }
  | { type: 'answer'; id: number; accept: boolean }
  | { type: 'embargo'; to: string }
  | { type: 'influence'; city: number }
  | { type: 'repay'; amount: number };

export function availableTechs(state: GameState, code: string): string[] {
  const f = state.factions[code];
  return Object.values(TECH_BY_ID)
    .filter((t) => !f.techs.includes(t.id) && t.requires.every((r) => f.techs.includes(r)))
    .map((t) => t.id);
}

export function buyCost(state: GameState, cityId: number): number {
  const city = state.cities[cityId];
  if (!city.queue) return Infinity;
  return Math.ceil(Math.max(0, itemCost(city, city.queue) - city.prodStock) * 2.2);
}

/** Applique une action d'une faction ; renvoie un message d'erreur ou null. */
export function applyAction(state: GameState, world: World, code: string, action: Action): string | null {
  const f = state.factions[code];
  if (!f || f.eliminated) return 'Faction inactive';
  switch (action.type) {
    case 'research': {
      if (!availableTechs(state, code).includes(action.tech)) return 'Technologie indisponible';
      f.research = action.tech;
      return null;
    }
    case 'produce': {
      const city = state.cities[action.city];
      if (!city || city.faction !== code) return 'Ville invalide';
      if (action.item) {
        const reason = canBuild(state, world, city, action.item);
        if (reason) return reason;
      }
      city.queue = action.item;
      return null;
    }
    case 'buy': {
      const city = state.cities[action.city];
      if (!city || city.faction !== code || !city.queue) return 'Rien à acheter';
      const def = BUILDING_BY_ID[city.queue.slice(2)];
      if (def && (def.kind === 'grand-projet' || def.kind === 'projet')) return 'Ce projet ne s\'achète pas';
      const cost = buyCost(state, action.city);
      if (f.treasury < cost) return 'Trésor insuffisant';
      f.treasury -= cost;
      city.prodStock = itemCost(city, city.queue);
      return null;
    }
    case 'tax': {
      f.taxRate = Math.max(0.1, Math.min(0.9, action.rate));
      return null;
    }
    case 'policies': {
      const list = [...new Set(action.policies)].filter((p) => POLICY_BY_ID[p]);
      if (list.length > policySlots(f)) return 'Pas assez d\'emplacements';
      const changes = list.filter((p) => !f.policies.includes(p)).length;
      const cost = changes * POLICY_CHANGE_COST;
      if (f.politicalCapital < cost) return `Capital politique insuffisant (${cost} requis)`;
      f.politicalCapital -= cost;
      f.policies = list;
      if (changes && f.isPlayer) record(state, 'info', code, `Nouvelles politiques : ${list.map((p) => POLICY_BY_ID[p].nom).join(', ') || 'aucune'}`);
      return null;
    }
    case 'route': {
      const a = state.cities[action.from];
      if (!a || a.faction !== code) return 'Ville de départ invalide';
      const reason = routeAllowed(state, world, action.from, action.to);
      if (reason) return reason;
      const ctx = buildContext(state, world);
      const used = state.tradeRoutes.filter((r) => r.faction === code).length;
      if (used >= routeCapacity(state, ctx, code)) return 'Toutes les routes commerciales sont utilisées';
      state.tradeRoutes.push({ id: state.nextRouteId++, from: action.from, to: action.to, faction: code });
      return null;
    }
    case 'cancelRoute': {
      state.tradeRoutes = state.tradeRoutes.filter((r) => !(r.id === action.id && r.faction === code));
      return null;
    }
    case 'accord': {
      if (!state.factions[action.to] || action.to === code) return 'Faction invalide';
      if (f.embargoes.includes(action.to)) return 'Levez d\'abord l\'embargo';
      proposeAccord(state, code, action.to, action.accord);
      return null;
    }
    case 'answer': {
      const p = state.proposals.find((x) => x.id === action.id);
      if (!p) return 'Proposition expirée';
      state.proposals = state.proposals.filter((x) => x.id !== action.id);
      const from = state.factions[p.from];
      if (action.accept) signAccord(from, f, p.type);
      else from.relations[code] = (from.relations[code] ?? 0) - 5;
      record(state, 'diplomatie', code, `Vous ${action.accept ? 'acceptez' : 'refusez'} la proposition de ${from.nom}`);
      return null;
    }
    case 'embargo': {
      if (!state.factions[action.to] || action.to === code) return 'Faction invalide';
      toggleEmbargo(state, code, action.to);
      return null;
    }
    case 'influence':
      return influenceCampaign(state, code, action.city);
    case 'repay': {
      const amount = Math.min(action.amount, f.treasury, f.debt);
      if (amount <= 0) return 'Rien à rembourser';
      f.treasury -= amount;
      f.debt -= amount;
      return null;
    }
  }
}
