import {
  BUILDING_BY_ID, CULTURE_VICTORY_SHARE, DISASTERS, SCIENCE_VICTORY_PROJECT, TECHS, TECH_BY_ID, climateMultiplier, cultureShare, techCost,
  type RiskKey,
} from '@dataciv/engine';
import { useState, type ReactNode } from 'react';
import { cityRisk, energyMix, factionYields, rank } from '../selectors';
import { usePlayer, useStore } from '../store';
import { compact, fmt, pct } from '../ui/format';
import { Panel, Section, Tabs } from '../ui/Panel';
import { Bar, Sparkline, StatRow } from '../ui/StatRow';

type AdvisorId = 'economie' | 'science' | 'culture' | 'energie' | 'risques';

const ADVISORS: [AdvisorId, string][] = [
  ['economie', '💰 Économie'],
  ['science', '🔬 Science'],
  ['culture', '🎭 Culture'],
  ['energie', '⚡ Énergie'],
  ['risques', '🌪️ Risques'],
];

const ENERGY_LABELS: Record<string, string> = {
  nucleaire: 'Nucléaire', hydraulique: 'Hydraulique', eolien: 'Éolien', solaire: 'Solaire', thermique: 'Thermique', bioenergie: 'Bioénergies', marine: 'Marine',
};

/** Cinq conseillers : chiffres clés, tendance et recommandations argumentées. */
export function AdvisorsPanel() {
  const [tab, setTab] = useState<AdvisorId>('economie');
  const openPanel = useStore((s) => s.openPanel);
  return (
    <Panel title="Conseillers" kind="Conseil" onClose={() => openPanel(null)}>
      <Tabs tabs={ADVISORS} value={tab} onChange={setTab} />
      {tab === 'economie' && <Economy />}
      {tab === 'science' && <Science />}
      {tab === 'culture' && <Culture />}
      {tab === 'energie' && <Energy />}
      {tab === 'risques' && <Risks />}
    </Panel>
  );
}

function Advice({ items }: { items: (string | false)[] }) {
  const shown = items.filter(Boolean) as string[];
  return (
    <Section title="Recommandations">
      {shown.length ? shown.map((a) => <p key={a}>• {a}</p>) : <p className="muted">Rien à signaler.</p>}
    </Section>
  );
}

function Trend({ title, values, children }: { title: string; values: number[]; children?: ReactNode }) {
  return (
    <Section title={title}>
      <Sparkline values={values} />
      {children}
    </Section>
  );
}

function Economy() {
  const p = usePlayer()!;
  const act = useStore((s) => s.act);
  const { faction: f } = p;
  const net = f.lastIncome.reduce((s, c) => s + c.value, 0);
  const [tax, setTax] = useState(f.taxRate);
  return (
    <>
      <Section title="Finances">
        <StatRow label="Trésor" value={`${fmt(f.treasury)} 💰`} />
        <StatRow label="Revenu net" value={`${net >= 0 ? '+' : ''}${fmt(net, 1)} / tour`} causes={f.lastIncome} tone={net < 0 ? 'neg' : 'pos'} />
        <StatRow label="Dette" value={fmt(f.debt)} tone={f.debt > 0 ? 'neg' : undefined} hint="intérêts 1,5 %/tour" />
        <label className="stat-row">
          <span className="stat-label">Taux d’imposition</span>
          <span className="stat-value">{pct(tax)}</span>
        </label>
        <input type="range" min={0.1} max={0.9} step={0.05} value={tax} onChange={(e) => setTax(Number(e.target.value))} onPointerUp={() => act({ type: 'tax', rate: tax })} onKeyUp={() => act({ type: 'tax', rate: tax })} />
        <p className="effects">Un impôt élevé remplit le trésor mais fait baisser la stabilité de toutes vos villes.</p>
        {f.debt > 0 && (
          <button className="secondary" disabled={f.treasury < 1} onClick={() => act({ type: 'repay', amount: Math.floor(f.treasury) })}>
            Rembourser {fmt(Math.min(f.treasury, f.debt))} de dette
          </button>
        )}
      </Section>
      <Trend title="Patrimoine net (trésor − dette)" values={f.history.map((h) => h.gold)} />
      <Advice
        items={[
          net < 0 && 'Le budget est déficitaire : relevez l’impôt, lancez le projet « Exportations » ou adoptez la « Rigueur budgétaire ».',
          f.debt > f.treasury * 2 && f.debt > 100 && 'La dette coûte des intérêts chaque tour : remboursez-la dès que possible.',
          f.taxRate > 0.65 && 'L’impôt élevé pèse sur la stabilité ; surveillez les villes au bord de la révolte.',
          f.treasury > 600 && 'Le trésor dort : achetez des bâtiments dans vos villes en retard.',
        ]}
      />
    </>
  );
}

function Science() {
  const p = usePlayer()!;
  const openPanel = useStore((s) => s.openPanel);
  const { state, faction: f, reports } = p;
  const science = factionYields(state, reports, f.code).science;
  const tech = f.research ? TECH_BY_ID[f.research] : null;
  const cost = tech ? techCost(tech.tier, f.techs.length) : 0;
  const leaders = Object.values(state.factions).filter((x) => !x.eliminated).sort((a, b) => b.techs.length - a.techs.length).slice(0, 5);
  const iter = state.megaprojects[SCIENCE_VICTORY_PROJECT];
  return (
    <>
      <Section title="Recherche">
        <StatRow label="Science par tour" value={fmt(science, 1)} hint={`rang ${rank(state, f.code, (c) => factionYields(state, reports, c).science)}`} />
        <StatRow label="Technologies" value={`${f.techs.length} / ${TECHS.length}`} />
        {tech ? <Bar value={f.researchProgress} max={cost} label={`${tech.nom} — ${Math.max(1, Math.ceil((cost - f.researchProgress) / Math.max(1, science)))} tours`} /> : <button className="primary" onClick={() => openPanel('technologies')}>Choisir une recherche</button>}
        <StatRow label="ITER" value={iter !== undefined ? `construit par ${state.factions[state.cities[iter].faction].nom}` : 'pas encore construit'} />
      </Section>
      <Section title="Course technologique">
        {leaders.map((x) => <Bar key={x.code} value={x.techs.length} max={TECHS.length} label={`${x.nom} — ${x.techs.length}`} color={x.code === f.code ? 'var(--gold)' : undefined} />)}
      </Section>
      <Trend title="Science par tour" values={f.history.map((h) => h.science)} />
      <Advice
        items={[
          !tech && 'Aucune recherche en cours : la science s’accumule sans débouché.',
          leaders[0].code !== f.code && `${leaders[0].nom} mène la course : la victoire scientifique exige ITER et tout l’arbre technologique.`,
          'Universités, instituts de recherche et districts Campus multiplient la science de vos villes étudiantes.',
        ]}
      />
    </>
  );
}

function Culture() {
  const p = usePlayer()!;
  const world = useStore((s) => s.world)!;
  const { state, faction: f, reports } = p;
  const share = cultureShare(state, f.code);
  const top = state.cities.filter((c) => c.faction === f.code).sort((a, b) => reports[b.id].yields.culture - reports[a.id].yields.culture).slice(0, 5);
  const wonders = world.data.merveilles.filter((w) => state.cities[state.tileOwner[w.tile]]?.faction === f.code);
  return (
    <>
      <Section title="Rayonnement">
        <StatRow label="Part de la culture française" value={pct(share, 1)} hint={`objectif ${pct(CULTURE_VICTORY_SHARE)} dès 2050`} />
        <Bar value={share} max={CULTURE_VICTORY_SHARE} label={`${pct(share / CULTURE_VICTORY_SHARE)} de l’objectif`} color="var(--gold)" />
        <StatRow label="Rang" value={rank(state, f.code, (c) => cultureShare(state, c))} />
        <StatRow label="Merveilles contrôlées" value={wonders.length} />
      </Section>
      <Section title="Villes les plus rayonnantes">
        {top.map((c) => <StatRow key={c.id} label={c.nom} value={`${fmt(reports[c.id].yields.culture, 1)} 🎭`} causes={reports[c.id].breakdown.culture} />)}
      </Section>
      <Trend title="Culture cumulée" values={f.history.map((h) => h.culture)} />
      <Advice
        items={[
          share < 0.1 && 'Musées, restauration du patrimoine et festivals augmentent la culture ; les politiques « Loto du patrimoine » et « Destination France » aussi.',
          'Les villes riches en monuments classés (base Mérimée) rapportent davantage de culture.',
        ]}
      />
    </>
  );
}

function Energy() {
  const p = usePlayer()!;
  const world = useStore((s) => s.world)!;
  const { state, faction: f } = p;
  const mix = Object.entries(energyMix(state, world, f.code)).sort((a, b) => b[1] - a[1]);
  const total = mix.reduce((s, [, v]) => s + v, 0);
  return (
    <>
      <Section title="Réseau électrique">
        <StatRow label="Production disponible" value={`${compact(f.energy.supply)} MW`} />
        <StatRow label="Demande" value={`${compact(f.energy.demand)} MW`} />
        <StatRow label="Bilan" value={`${f.energy.balance >= 0 ? '+' : ''}${compact(f.energy.balance)} MW`} tone={f.energy.balance < 0 ? 'neg' : 'pos'} />
        <StatRow label="Échanges sur le marché" value={`${f.energy.trade >= 0 ? '+' : ''}${fmt(f.energy.trade, 1)} 💰/tour`} />
        <StatRow label="Prix national" value={`×${fmt(state.energyPrice, 2)}`} />
      </Section>
      <Section title="Parc installé (registre ODRÉ)">
        {mix.map(([k, v]) => <Bar key={k} value={v} max={total} label={`${ENERGY_LABELS[k] ?? k} — ${compact(v)} MW`} />)}
      </Section>
      <Section title="Climat">
        <StatRow label="Réchauffement" value={`+${fmt(state.climate.warming, 2)} °C`} />
        <StatRow label="Émissions (indice)" value={fmt(state.climate.emissions, 2)} />
        <StatRow label="Multiplicateur de catastrophes" value={`×${fmt(climateMultiplier(state), 2)}`} />
      </Section>
      <Advice
        items={[
          f.energy.balance < 0 && 'Déficit électrique : la production de vos villes baisse. Construisez parcs solaires, éoliens ou un SMR, ou signez un accord énergétique.',
          f.energy.balance > f.energy.demand * 0.3 && 'Large excédent : vous vendez de l’électricité au reste de la France.',
          state.climate.warming > 2.5 && 'Le réchauffement accélère les catastrophes ; la « Planification écologique » réduit les émissions.',
        ]}
      />
    </>
  );
}

function Risks() {
  const p = usePlayer()!;
  const world = useStore((s) => s.world)!;
  const selectCity = useStore((s) => s.selectCity);
  const { state, faction: f } = p;
  const mine = state.cities.filter((c) => c.faction === f.code);
  const active = mine.filter((c) => c.disaster);
  const exposed = mine
    .map((c) => {
      const r = cityRisk(state, world, c.id);
      const [kind, value] = Object.entries(r).sort((a, b) => b[1] - a[1])[0] ?? ['inondation', 0];
      return { city: c, kind: kind as RiskKey, value };
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);
  const PROTECTION: Record<RiskKey, string> = { inondation: 'digues', secheresse: 'retenues', feu: 'sdis', seisme: 'parasismique', tempete: 'digues', mouvement: 'parasismique' };
  return (
    <>
      <Section title="Catastrophes en cours">
        {active.length ? active.map((c) => <StatRow key={c.id} label={c.nom} value={`${DISASTERS[c.disaster!.kind].nom} · ${c.disaster!.turns} t.`} tone="neg" />) : <p className="muted">Aucune.</p>}
      </Section>
      <Section title="Villes les plus exposées (arrêtés CatNat)">
        {exposed.map(({ city, kind, value }) => {
          const protection = PROTECTION[kind];
          const has = city.buildings.includes(protection);
          return (
            <button key={city.id} className="card" style={{ width: '100%', textAlign: 'left', marginBottom: 6 }} onClick={() => selectCity(city.id, true)}>
              <span className="card-title">
                {city.nom}
                <small className="muted">{fmt(value, 1)} arrêtés</small>
              </span>
              <span className="effects">
                Risque principal : {DISASTERS[kind].nom} · {has ? `protégée (${BUILDING_BY_ID[protection].nom})` : `à protéger : ${BUILDING_BY_ID[protection].nom}`}
              </span>
            </button>
          );
        })}
      </Section>
      <Advice
        items={[
          `Le réchauffement multiplie la fréquence des catastrophes par ${fmt(climateMultiplier(state), 2)}.`,
          exposed.some((e) => !e.city.buildings.includes(PROTECTION[e.kind])) && 'Protégez en priorité les grandes villes exposées : une catastrophe ampute nourriture, production et or pendant plusieurs tours.',
        ]}
      />
    </>
  );
}
