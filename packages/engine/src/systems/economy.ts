import type { CityReport } from '../city';
import { TECH_BY_ID, techCost } from '../content/techs';
import type { TurnContext } from '../context';
import { record } from '../log';
import type { Cause, GameState } from '../types';

export const INTEREST_RATE = 0.015;
/** Part de l'or produit par les villes qui remonte au trésor régional, à 100 % d'imposition. */
export const TAX_SHARE = 0.45;
/** La dotation de l'État baisse de 0,5 % par trimestre. */
export const GRANT_DECAY = 0.995;

/** Trésor, fiscalité, dette, recherche, culture et capital politique de chaque faction. */
export function runEconomy(state: GameState, ctx: TurnContext, reports: CityReport[]): void {
  for (const [code, f] of Object.entries(state.factions)) {
    if (f.eliminated) continue;
    let gold = 0;
    let science = 0;
    let culture = 0;
    let upkeep = 0;
    state.cities.forEach((city, id) => {
      if (city.faction !== code) return;
      const r = reports[id];
      gold += r.yields.gold;
      science += r.yields.science;
      culture += r.yields.culture;
      upkeep += r.upkeep;
      city.cultureStock += r.yields.culture;
    });
    const fx = ctx.factionFx[code];
    const taxed = gold * f.taxRate * TAX_SHARE;
    const interest = f.debt * INTEREST_RATE;
    const income: Cause[] = [
      { label: `Recettes fiscales (taux ${Math.round(f.taxRate * 100)} %)`, value: taxed },
      { label: "Entretien des bâtiments et districts", value: -upkeep },
      { label: 'Marché de l\'électricité', value: f.energy.trade },
      { label: 'Intérêts de la dette', value: -interest },
      { label: 'Politiques', value: fx.goldPerTurn },
      { label: "Dotation de l'État", value: f.grant ?? 0 },
    ].map((c) => ({ ...c, value: Math.round(c.value * 10) / 10 }));
    const net = income.reduce((s, c) => s + c.value, 0);
    f.lastIncome = income;
    f.grant = (f.grant ?? 0) * GRANT_DECAY;
    f.treasury += net;
    if (f.treasury < 0) {
      f.debt += -f.treasury;
      f.treasury = 0;
      if (f.isPlayer) record(state, 'economie', code, `Trésor vide : la dette monte à ${Math.round(f.debt)} or`, { causes: income });
    }

    f.cultureTotal += culture;
    f.politicalCapital += 1 + culture / 60 + fx.politicalCapital;

    f.researchProgress += science;
    if (f.research) {
      const tech = TECH_BY_ID[f.research];
      const cost = techCost(tech.tier, f.techs.length);
      if (f.researchProgress >= cost) {
        f.researchProgress -= cost;
        const first = !Object.values(state.factions).some((o) => o.techs.includes(tech.id));
        f.techs.push(tech.id);
        if (f.isPlayer || first) {
          record(state, 'recherche', code, `${f.nom} découvre ${first ? 'en premier ' : ''}: ${tech.nom}`, {
            causes: [{ label: 'Coût', value: cost }, { label: 'Science par tour', value: Math.round(science) }],
          });
        }
        f.research = null;
      }
    }
  }
}
