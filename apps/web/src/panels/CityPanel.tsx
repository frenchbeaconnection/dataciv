import {
  BUILDINGS, DISASTERS, INFLUENCE_COST, RESOURCE_LABELS, YIELD_KEYS, YIELD_LABELS, buyCost, canBuild, citySize, describeEffects,
  itemCost, itemName, type CityReport, type CityState, type GameState,
} from '@dataciv/engine';
import { useMemo } from 'react';
import { FACTION_COLORS, TERRAIN_LABELS, hex } from '../map/colors';
import { useStore } from '../store';
import { compact, fmt, pct, YIELD_ICONS } from '../ui/format';
import { Panel, Section } from '../ui/Panel';
import { Bar, StatRow } from '../ui/StatRow';
import { Why } from '../ui/Why';

/** Vue de la sélection : données réelles de la case, puis vue de la ville qui la possède. */
export function CityPanel() {
  const tile = useStore((s) => s.selectedTile);
  const cityId = useStore((s) => s.selectedCity);
  const snapshot = useStore((s) => s.snapshot)!;
  const openPanel = useStore((s) => s.openPanel);
  const world = useStore((s) => s.world)!;
  const city = cityId !== null ? snapshot.state.cities[cityId] : null;
  const title = city ? city.nom : tile !== null ? TERRAIN_LABELS[world.data.tiles.terrain[tile]] : 'Sélection';
  const subtitle = city ? `${snapshot.state.factions[city.faction].nom} · taille ${citySize(city.pop)} · ${compact(city.pop)} hab.` : undefined;
  return (
    <Panel
      title={title}
      subtitle={subtitle}
      kind={city ? 'Ville' : tile !== null ? 'Case' : 'Sélection'}
      accent={city ? hex(FACTION_COLORS[city.faction]) : undefined}
      onClose={() => openPanel(null)}
    >
      {tile === null && <p className="muted">Touchez une case de la carte pour voir ses données et la ville qui l’administre.</p>}
      {city && <CityView city={city} report={snapshot.reports[city.id]} state={snapshot.state} />}
      {tile !== null && <TileView tile={tile} />}
    </Panel>
  );
}

function CityView({ city, report, state }: { city: CityState; report: CityReport; state: GameState }) {
  const world = useStore((s) => s.world)!;
  const act = useStore((s) => s.act);
  const data = world.cityData[city.id];
  const mine = city.faction === state.player;
  const f = state.factions[state.player];
  return (
    <>
      <Section title="Rendements par tour">
        {data.titre && <p><span className="tag" style={{ borderColor: hex(FACTION_COLORS[city.faction]) }}>{data.titre}</span></p>}
        <div className="grid-2">
          {YIELD_KEYS.map((k) => (
            <StatRow key={k} label={`${YIELD_ICONS[k]} ${YIELD_LABELS[k]}`} value={fmt(report.yields[k], 1)} causes={report.breakdown[k]} />
          ))}
        </div>
        <StatRow
          label="Stabilité"
          value={`${fmt(city.stability)} / 100`}
          tone={city.stability < 35 ? 'neg' : city.stability < 50 ? 'warn' : undefined}
          causes={report.stabilityCauses}
          hint={`cible ${fmt(report.stabilityTarget)}`}
        />
        <StatRow label="Entretien" value={`${fmt(report.upkeep, 1)} or`} />
        {city.disaster && (
          <StatRow label="Catastrophe en cours" value={`${DISASTERS[city.disaster.kind].nom} (${city.disaster.turns} tours)`} tone="neg" />
        )}
      </Section>

      {mine ? <ProductionView city={city} report={report} state={state} /> : (
        <Section title="Influence">
          <p className="muted">Une campagne d’influence fait baisser la stabilité de cette ville. Si elle s’effondre, la ville peut faire sécession vers votre région.</p>
          <button className="secondary" disabled={f.politicalCapital < INFLUENCE_COST} onClick={() => act({ type: 'influence', city: city.id })}>
            Campagne d’influence ({INFLUENCE_COST} capital politique)
          </button>
        </Section>
      )}

      <Section title="Districts" aside={<small>quotient de localisation</small>}>
        {city.districts.length === 0 && <p className="muted">Aucune spécialisation marquée.</p>}
        <ul className="list">
          {city.districts.map((d) => {
            const def = world.data.districts[d.id];
            const real = data.districts.find((x) => x.id === d.id);
            return (
              <li key={d.id} className="stat-row">
                <span>
                  {def.label} <small className="muted">niv. {d.level} · {YIELD_LABELS[def.rendement]}</small>
                </span>
                <span className="muted">{real ? `×${fmt(real.lq, 1)} · ${compact(real.emplois)} emplois` : 'construit'}</span>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title="Main-d’œuvre" aside={<small>part locale / nationale</small>}>
        <Workforce workforce={city.workforce} />
      </Section>

      <Section title="Bâtiments">
        {city.buildings.length ? city.buildings.map((b) => <span key={b} className="tag">{itemName(world, `b:${b}`)}</span>) : <p className="muted">Aucun</p>}
      </Section>
    </>
  );
}

function Workforce({ workforce }: { workforce: Record<string, number> }) {
  const citoyens = useStore((s) => s.world!.data.citoyens);
  const total = Object.values(workforce).reduce((a, b) => a + b, 0) || 1;
  const rows = Object.entries(workforce).filter(([k]) => citoyens[k]).sort((a, b) => b[1] - a[1]);
  const max = Math.max(...rows.map(([, n]) => n / total));
  return (
    <>
      {rows.map(([k, n]) => {
        const share = n / total;
        const lq = citoyens[k].national ? share / citoyens[k].national : 0;
        return (
          <Bar
            key={k}
            value={share}
            max={max}
            color={lq > 1.3 ? 'var(--pos)' : lq < 0.7 ? 'var(--warn)' : 'var(--accent)'}
            label={`${citoyens[k].label} — ${pct(share, 1)}${lq ? ` (×${fmt(lq, 1)})` : ''}`}
          />
        );
      })}
    </>
  );
}

function ProductionView({ city, report, state }: { city: CityState; report: CityReport; state: GameState }) {
  const world = useStore((s) => s.world)!;
  const act = useStore((s) => s.act);
  const busy = useStore((s) => s.busy);
  const f = state.factions[state.player];
  const options = useMemo(() => {
    const items = [...BUILDINGS.map((b) => `b:${b.id}`), ...Object.keys(world.data.districts).map((d) => `d:${d}`)];
    return items.filter((item) => !canBuild(state, world, city, item));
  }, [state, world, city]);
  const prod = Math.max(0.1, report.yields.production);
  const cost = city.queue ? itemCost(city, city.queue) : 0;
  const buy = buyCost(state, city.id);
  const describe = (item: string) => {
    const [kind, id] = item.split(':');
    if (kind === 'd') return `+ ${YIELD_LABELS[world.data.districts[id].rendement].toLowerCase()}, attire la main-d’œuvre spécialisée`;
    const b = BUILDINGS.find((x) => x.id === id)!;
    return [b.description, ...describeEffects(b.effects), b.upkeep ? `entretien ${b.upkeep}` : ''].filter(Boolean).join(' · ');
  };
  return (
    <Section title="Production" aside={<small>{fmt(prod, 1)} ⚙️/tour</small>}>
      {city.queue ? (
        <>
          <Bar value={city.prodStock} max={cost} label={`${itemName(world, city.queue)} — ${fmt(city.prodStock)}/${fmt(cost)}`} />
          <div className="row">
            <span className="muted">{Number.isFinite(cost) ? `${Math.max(1, Math.ceil((cost - city.prodStock) / prod))} tours` : 'projet continu'}</span>
            {Number.isFinite(buy) && buy > 0 && (
              <button className="secondary small" disabled={busy || f.treasury < buy} onClick={() => act({ type: 'buy', city: city.id })}>
                Acheter ({fmt(buy)} 💰)
              </button>
            )}
            <button className="ghost small" onClick={() => act({ type: 'produce', city: city.id, item: null })}>
              Annuler
            </button>
          </div>
        </>
      ) : (
        <p className="warn">Rien en production : choisissez un chantier.</p>
      )}
      <ul className="list" style={{ marginTop: 8 }}>
        {options.map((item) => {
          const c = itemCost(city, item);
          return (
            <li key={item}>
              <button className={`card${city.queue === item ? ' selected' : ''}`} style={{ width: '100%', textAlign: 'left' }} onClick={() => act({ type: 'produce', city: city.id, item })}>
                <span className="card-title">
                  {itemName(world, item)}
                  <small className="muted">{fmt(c)} ⚙️ · {Math.max(1, Math.ceil(c / prod))} t.</small>
                </span>
                <span className="effects">{describe(item)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function TileView({ tile }: { tile: number }) {
  const world = useStore((s) => s.world)!;
  const t = world.data.tiles;
  const dep = world.data.departements.find((d) => d.code === t.dep[tile]);
  const wonders = world.wondersByTile.get(tile) ?? [];
  const risks = (['inondation', 'secheresse', 'seisme', 'tempete', 'mouvement', 'feu'] as const)
    .map((k) => ({ label: DISASTERS[k].nom, value: world.risk[k][tile] }))
    .filter((r) => r.value > 0);
  return (
    <>
      {wonders.length > 0 && (
        <Section title="Merveilles">
          {wonders.map((w) => (
            <div key={w.id} className="card">
              <span className="card-title">⭐ {w.nom}</span>
              <span className="effects">
                {w.regle} — {compact(w.valeur)} {w.unite}
              </span>
              <span className="effects">
                {Object.entries(w.effet).map(([k, v]) => `+${v} ${YIELD_LABELS[k as keyof typeof YIELD_LABELS].toLowerCase()}`).join(', ')}
              </span>
            </div>
          ))}
        </Section>
      )}
      <Section title="Case (données réelles)" aside={<small>{dep ? `${dep.nom} (${dep.code})` : ''}</small>}>
        <div className="grid-2">
          <StatRow label="Terrain" value={`${TERRAIN_LABELS[t.terrain[tile]]}${t.collines[tile] ? ', collines' : ''}${t.cote[tile] ? ', côte' : ''}`} />
          <StatRow label="Ressource" value={RESOURCE_LABELS[t.ressource[tile]] ?? '—'} />
          <StatRow label="Altitude" value={`${fmt(t.altitude[tile])} m`} />
          <StatRow label="Population" value={compact(t.population[tile])} />
          <StatRow label="Niveau de vie" value={t.revenu[tile] ? `${fmt(t.revenu[tile])} €` : '—'} />
          <StatRow label="Diplômés du sup." value={t.diplomes[tile] ? `${fmt(t.diplomes[tile], 1)} %` : '—'} />
          <StatRow label="Emplois salariés" value={compact(t.emplois[tile])} />
          <StatRow label="Étudiants" value={compact(t.etudiants[tile])} />
          <StatRow label="Électricité" value={t.energie_mw[tile] ? `${compact(t.energie_mw[tile])} MW ${t.energie_type[tile]}` : '—'} />
          <StatRow label="Monuments" value={fmt(t.monuments[tile])} />
        </div>
        <StatRow
          label="Rendement de la case"
          value={
            <Why causes={YIELD_KEYS.map((k) => ({ label: YIELD_LABELS[k], value: t[k][tile] }))} title="Rendements de base">
              {YIELD_KEYS.filter((k) => t[k][tile] > 0).map((k) => `${YIELD_ICONS[k]}${fmt(t[k][tile], 1)}`).join(' ')}
            </Why>
          }
        />
        {risks.length > 0 && <StatRow label="Arrêtés CatNat" value={<Why causes={risks} title="Arrêtés de catastrophe naturelle par commune">{fmt(risks.reduce((s, r) => s + r.value, 0), 1)}</Why>} />}
      </Section>
    </>
  );
}
