import type { RiskKey, YieldKey, Yields } from '../types';

/** Effets communs aux bâtiments, technologies et politiques. */
export interface Effects {
  flat?: Partial<Yields>;
  pct?: Partial<Yields>;
  stability?: number;
  powerMw?: number;
  powerCf?: number;
  energyDemandMw?: number;
  energyDemandPct?: number;
  tradeRoutes?: number;
  upkeepPct?: number;
  attractiveness?: number;
  emissionsPct?: number;
  mitigation?: Partial<Record<RiskKey, number>>;
  workforceDrift?: Record<string, number>;
  policySlots?: number;
  politicalCapital?: number;
  renewablePct?: number;
  nuclearPct?: number;
  growth?: number;
  districtPct?: number;
  goldPerTurn?: number;
}

export function addEffects(target: Required<Effects>, e: Effects): void {
  for (const key of Object.keys(e) as (keyof Effects)[]) {
    const v = e[key];
    if (v === undefined) continue;
    if (typeof v === 'number') {
      (target[key] as number) += v;
    } else {
      const dst = target[key] as Record<string, number>;
      for (const [k, x] of Object.entries(v as Record<string, number>)) dst[k] = (dst[k] ?? 0) + x;
    }
  }
}

export function emptyEffects(): Required<Effects> {
  return {
    flat: {}, pct: {}, stability: 0, powerMw: 0, powerCf: 0, energyDemandMw: 0, energyDemandPct: 0,
    tradeRoutes: 0, upkeepPct: 0, attractiveness: 0, emissionsPct: 0, mitigation: {}, workforceDrift: {},
    policySlots: 0, politicalCapital: 0, renewablePct: 0, nuclearPct: 0, growth: 0, districtPct: 0, goldPerTurn: 0,
  };
}

export function describeEffects(e: Effects): string[] {
  const labels: Record<YieldKey, string> = { food: 'nourriture', production: 'production', gold: 'or', science: 'science', culture: 'culture', faith: 'foi' };
  const out: string[] = [];
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  for (const [k, v] of Object.entries(e.flat ?? {})) out.push(`${sign(v)} ${labels[k as YieldKey]}`);
  for (const [k, v] of Object.entries(e.pct ?? {})) out.push(`${sign(Math.round(v * 100))} % ${labels[k as YieldKey]}`);
  if (e.stability) out.push(`${sign(e.stability)} stabilité`);
  if (e.powerMw) out.push(`+${e.powerMw} MW installés`);
  if (e.energyDemandMw) out.push(`${sign(e.energyDemandMw)} MW de consommation`);
  if (e.energyDemandPct) out.push(`${sign(Math.round(e.energyDemandPct * 100))} % de consommation électrique`);
  if (e.tradeRoutes) out.push(`${sign(e.tradeRoutes)} route commerciale`);
  if (e.upkeepPct) out.push(`${sign(Math.round(e.upkeepPct * 100))} % d'entretien`);
  if (e.attractiveness) out.push(`${sign(e.attractiveness)} attractivité`);
  if (e.emissionsPct) out.push(`${sign(Math.round(e.emissionsPct * 100))} % d'émissions`);
  for (const [k, v] of Object.entries(e.mitigation ?? {})) out.push(`−${Math.round(v * 100)} % de dégâts (${k})`);
  if (e.policySlots) out.push(`+${e.policySlots} emplacement de politique`);
  if (e.politicalCapital) out.push(`+${e.politicalCapital} capital politique/tour`);
  if (e.renewablePct) out.push(`+${Math.round(e.renewablePct * 100)} % de production renouvelable`);
  if (e.nuclearPct) out.push(`+${Math.round(e.nuclearPct * 100)} % de production nucléaire`);
  if (e.growth) out.push(`${sign(e.growth * 100)} % de croissance démographique`);
  if (e.districtPct) out.push(`+${Math.round(e.districtPct * 100)} % de rendement des districts`);
  if (e.goldPerTurn) out.push(`${sign(e.goldPerTurn)} or/tour`);
  if (e.workforceDrift) out.push(`Requalifie la main-d'oeuvre (${Object.keys(e.workforceDrift).join(', ')})`);
  return out;
}
