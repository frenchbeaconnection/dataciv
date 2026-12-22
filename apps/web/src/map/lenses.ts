import { RISK_KEYS, type GameState, type World } from '@dataciv/engine';
import { PALETTE, RAMPS, TERRAIN_COLORS, TERRAIN_LABELS, mix, ramp } from './colors';
import { hash01 } from './lod';
import { SEA_COAST, SEA_DEEP, SEA_SHELF } from './sea';

export type LensId = 'aucune' | 'relief' | 'revenus' | 'diplomes' | 'emploi' | 'energie' | 'risques' | 'culture' | 'population';

export type Legend =
  | { kind: 'gradient'; stops: number[]; min: string; max: string; unit: string }
  | { kind: 'categories'; items: { label: string; color: number }[] };

export interface LensResult {
  colors: number[];
  legend: Legend;
}

export interface LensDef {
  id: LensId;
  label: string;
  source: string;
  compute(world: World, state: GameState | null): LensResult;
}

const NO_DATA = 0x16344d;
const OCEAN = 0x0d2a47;
const fmt = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 0 });

/** Rampe continue entre deux bornes, éventuellement en échelle logarithmique. */
function continuous(values: ArrayLike<number>, stops: number[], min: number, max: number, unit: string, log = false): LensResult {
  const f = log ? (v: number) => Math.log10(1 + v) : (v: number) => v;
  const lo = f(min);
  const span = f(max) - lo || 1;
  const colors = Array.from(values, (v) => (v > 0 || min === 0 ? ramp(stops, (f(v) - lo) / span) : NO_DATA));
  return { colors, legend: { kind: 'gradient', stops, min: fmt(min), max: `${fmt(max)}+`, unit } };
}

function categories(values: string[], labels: Record<string, string>): LensResult {
  const keys = Object.keys(labels);
  const color = (k: string) => PALETTE[keys.indexOf(k) % PALETTE.length];
  return {
    colors: values.map((v) => (v && labels[v] ? color(v) : NO_DATA)),
    legend: { kind: 'categories', items: keys.map((k) => ({ label: labels[k], color: color(k) })) },
  };
}

const ENERGY_LABELS: Record<string, string> = {
  nucleaire: 'Nucléaire', hydraulique: 'Hydraulique', eolien: 'Éolien', solaire: 'Solaire',
  thermique: 'Thermique', bioenergie: 'Bioénergies', marine: 'Énergies marines',
};

export const LENSES: LensDef[] = [
  {
    id: 'aucune',
    label: 'Carte politique',
    source: 'Partie en cours, Corine Land Cover',
    compute(world, state) {
      const t = world.data.tiles;
      const colors = t.terrain.map((terrain, i) => {
        const base = TERRAIN_COLORS[terrain] ?? NO_DATA;
        const shaded = mix(base, hash01(i, 7) < 0.5 ? 0xffffff : 0x000000, hash01(i, 8) * 0.05);
        return !state || state.explored[i] ? shaded : mix(shaded, OCEAN, 0.55);
      });
      const items = [
        ...Object.entries(TERRAIN_LABELS).map(([k, label]) => ({ label, color: TERRAIN_COLORS[k] })),
        { label: 'Eaux côtières', color: SEA_COAST },
        { label: 'Plateau', color: SEA_SHELF },
        { label: 'Large', color: SEA_DEEP },
      ];
      return { colors, legend: { kind: 'categories', items } };
    },
  },
  {
    id: 'relief',
    label: 'Relief',
    source: 'IGN RGE ALTI',
    compute: (world) => continuous(world.data.tiles.altitude, RAMPS.relief, 0, 2500, 'm'),
  },
  {
    id: 'revenus',
    label: 'Revenus',
    source: 'INSEE Filosofi',
    compute: (world) => continuous(world.data.tiles.revenu, RAMPS.viridis, 20000, 32000, '€/an (niveau de vie médian)'),
  },
  {
    id: 'diplomes',
    label: 'Diplômes',
    source: 'INSEE Recensement',
    compute: (world) => continuous(world.data.tiles.diplomes, RAMPS.bleu, 12, 50, '% diplômés du supérieur'),
  },
  {
    id: 'emploi',
    label: 'Emploi dominant',
    source: 'URSSAF (main-d’œuvre des villes)',
    compute(world, state) {
      const citoyens = world.data.citoyens;
      const dominant = world.cityData.map((c, id) => {
        const wf = state?.cities[id].workforce ?? c.citoyens;
        const total = Object.values(wf).reduce((a, b) => a + b, 0) || 1;
        let best = '';
        let bestLq = 0;
        for (const [k, n] of Object.entries(wf)) {
          const lq = n / total / (citoyens[k]?.national || Infinity);
          if (lq > bestLq) [best, bestLq] = [k, lq];
        }
        return best;
      });
      const owners = state?.tileOwner ?? world.data.tiles.ville;
      const labels = Object.fromEntries(Object.entries(citoyens).filter(([, c]) => c.national > 0).map(([k, c]) => [k, c.label]));
      return categories(owners.map((o) => (o >= 0 ? dominant[o] : '')), labels);
    },
  },
  {
    id: 'energie',
    label: 'Énergie',
    source: 'ODRÉ, registre des installations',
    compute(world) {
      const t = world.data.tiles;
      const res = categories(t.energie_type, ENERGY_LABELS);
      res.colors = res.colors.map((c, i) => (t.energie_mw[i] >= 1 ? mix(NO_DATA, c, Math.min(1, 0.35 + Math.log10(t.energie_mw[i]) / 3.5)) : NO_DATA));
      return res;
    },
  },
  {
    id: 'risques',
    label: 'Risques',
    source: 'Géorisques GASPAR',
    compute(world) {
      const total = Array.from({ length: world.size }, (_, i) =>
        RISK_KEYS.reduce((s, k) => s + world.risk[k][i] / Math.max(1e-6, world.riskTotal[k] / world.size), 0) / RISK_KEYS.length,
      );
      return continuous(total, RAMPS.chaleur, 0, 3, 'indice (1 = moyenne nationale)');
    },
  },
  {
    id: 'culture',
    label: 'Culture',
    source: 'Mérimée, fréquentation des musées',
    compute(world) {
      const t = world.data.tiles;
      const v = t.monuments.map((m, i) => m + t.musees[i] / 20000);
      return continuous(v, RAMPS.culture, 0, 100, 'monuments (+ 1 par 20 000 entrées)', true);
    },
  },
  {
    id: 'population',
    label: 'Population',
    source: 'INSEE',
    compute: (world) => continuous(world.data.tiles.population, RAMPS.chaleur, 1000, 500000, 'habitants par case', true),
  },
];

export const LENS_BY_ID = Object.fromEntries(LENSES.map((l) => [l.id, l])) as Record<LensId, LensDef>;
