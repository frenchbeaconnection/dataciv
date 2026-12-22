import { POLICIES, POLICY_CHANGE_COST, TECH_BY_ID, describeEffects, policySlots } from '@dataciv/engine';
import { useEffect, useState } from 'react';
import { usePlayer, useStore } from '../store';
import { fmt } from '../ui/format';
import { Panel, Section } from '../ui/Panel';

const FAMILIES = { economie: 'Économie', societe: 'Société', environnement: 'Environnement' } as const;

/** Politiques régionales : emplacements limités, changement payé en capital politique. */
export function PoliciesPanel() {
  const p = usePlayer()!;
  const act = useStore((s) => s.act);
  const openPanel = useStore((s) => s.openPanel);
  const { faction: f } = p;
  const [chosen, setChosen] = useState<string[]>(f.policies);
  useEffect(() => setChosen(f.policies), [f.policies]);
  const slots = policySlots(f);
  const changes = chosen.filter((x) => !f.policies.includes(x)).length;
  const cost = changes * POLICY_CHANGE_COST;
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < slots ? [...c, id] : c));
  const dirty = chosen.length !== f.policies.length || changes > 0;
  return (
    <Panel title="Politiques" kind="Gouvernement" subtitle={`${chosen.length} / ${slots} emplacements · ${fmt(f.politicalCapital)} capital politique`} onClose={() => openPanel(null)}>
      <Section title="Programme">
        <p className="effects">Chaque nouvelle politique coûte {POLICY_CHANGE_COST} de capital politique. La culture et certaines technologies en rapportent.</p>
        <div className="row">
          <button className="primary" disabled={!dirty || cost > f.politicalCapital} onClick={() => act({ type: 'policies', policies: chosen })}>
            Adopter ({cost} capital)
          </button>
          {dirty && <button className="ghost" onClick={() => setChosen(f.policies)}>Annuler</button>}
        </div>
      </Section>
      {(Object.keys(FAMILIES) as (keyof typeof FAMILIES)[]).map((fam) => (
        <Section key={fam} title={FAMILIES[fam]}>
          <ul className="list">
            {POLICIES.filter((x) => x.famille === fam).map((x) => {
              const locked = x.tech && !f.techs.includes(x.tech);
              const on = chosen.includes(x.id);
              return (
                <li key={x.id}>
                  <button className={`card${on ? ' selected' : ''}${locked ? ' locked' : ''}`} style={{ width: '100%', textAlign: 'left' }} disabled={!!locked} onClick={() => toggle(x.id)}>
                    <span className="card-title">
                      {x.nom}
                      <small>{on ? '✓ adoptée' : locked ? `requiert ${TECH_BY_ID[x.tech!].nom}` : ''}</small>
                    </span>
                    <span className="effects">{x.description}</span>
                    <span className="effects">{describeEffects(x.effects).join(' · ')}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Section>
      ))}
    </Panel>
  );
}
