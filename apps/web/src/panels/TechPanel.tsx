import { BRANCHES, BUILDINGS, POLICIES, TECHS, TECH_BY_ID, availableTechs, describeEffects, techCost } from '@dataciv/engine';
import { factionYields } from '../selectors';
import { usePlayer, useStore } from '../store';
import { fmt } from '../ui/format';
import { Panel, Section } from '../ui/Panel';
import { Bar } from '../ui/StatRow';

/** Arbre technologique en quatre branches. */
export function TechPanel() {
  const p = usePlayer()!;
  const act = useStore((s) => s.act);
  const openPanel = useStore((s) => s.openPanel);
  const { state, faction: f, reports } = p;
  const available = new Set(availableTechs(state, f.code));
  const science = Math.max(1, factionYields(state, reports, f.code).science);
  const current = f.research ? TECH_BY_ID[f.research] : null;
  return (
    <Panel title="Recherche" kind="Sciences" subtitle={`${f.techs.length} / ${TECHS.length} technologies · ${fmt(science)} 🔬/tour`} onClose={() => openPanel(null)} wide>
      {current && (
        <Section title="En cours">
          <Bar value={f.researchProgress} max={techCost(current.tier, f.techs.length)} label={`${current.nom} — ${fmt(f.researchProgress)}/${fmt(techCost(current.tier, f.techs.length))}`} />
        </Section>
      )}
      {(Object.keys(BRANCHES) as (keyof typeof BRANCHES)[]).map((branch) => (
        <Section key={branch} title={BRANCHES[branch]}>
          <div className="cards">
            {TECHS.filter((t) => t.branche === branch)
              .sort((a, b) => a.tier - b.tier)
              .map((t) => {
                const known = f.techs.includes(t.id);
                const open = available.has(t.id);
                const cost = techCost(t.tier, f.techs.length);
                const unlocks = [
                  ...BUILDINGS.filter((b) => b.tech === t.id).map((b) => b.nom),
                  ...POLICIES.filter((x) => x.tech === t.id).map((x) => `politique ${x.nom}`),
                ];
                const cls = known ? 'done' : f.research === t.id ? 'selected' : open ? '' : 'locked';
                return (
                  <button key={t.id} className={`card ${cls}`} style={{ textAlign: 'left' }} disabled={!open} onClick={() => act({ type: 'research', tech: t.id })}>
                    <span className="card-title">
                      {t.nom}
                      <small className="muted">{known ? '✓' : `${fmt(cost)} · ${Math.ceil(cost / science)} t.`}</small>
                    </span>
                    <span className="effects">{t.description}</span>
                    <span className="effects">{describeEffects(t.effects).join(' · ')}</span>
                    {unlocks.length > 0 && <span className="effects">Débloque : {unlocks.join(', ')}</span>}
                    {!known && !open && <span className="effects">Requiert : {t.requires.map((r) => TECH_BY_ID[r].nom).join(', ')}</span>}
                  </button>
                );
              })}
          </div>
        </Section>
      ))}
    </Panel>
  );
}
