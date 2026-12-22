import { useMemo, useState } from 'react';
import { FACTION_COLORS, hex } from '../map/colors';
import { useStore } from '../store';
import { compact, fmt } from '../ui/format';
import { Panel, Section } from '../ui/Panel';

type Row = { code: string; nom: string; reg: string } & Record<string, number | string | null>;

const W = 600;
const H = 360;
const PAD = 44;

function num(row: Row, key: string): number | null {
  const v = row[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function correlation(xs: number[], ys: number[]): number {
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  return sxy / Math.sqrt(sxx * syy || 1);
}

/** Explorer : n'importe quelle colonne pour les 96 départements, en tableau et en nuage de points, lié à la carte. */
export function ExplorerPanel() {
  const explorer = useStore((s) => s.explorer)!;
  const world = useStore((s) => s.world)!;
  const highlight = useStore((s) => s.highlightDeps);
  const setHighlight = useStore((s) => s.setHighlight);
  const openPanel = useStore((s) => s.openPanel);
  const cols = explorer.colonnes;
  const [x, setX] = useState('part_diplomes_sup');
  const [y, setY] = useState('revenu_median');
  const [sort, setSort] = useState<{ key: string; desc: boolean }>({ key: 'population', desc: true });
  const rows = explorer.lignes as Row[];

  const focus = (code: string) => {
    setHighlight([code]);
    const t = world.data.tiles;
    let best = -1;
    t.dep.forEach((d, i) => {
      if (d === code && (best < 0 || t.population[i] > t.population[best])) best = i;
    });
    if (best >= 0) useStore.setState({ focusTile: { tile: best, at: Date.now() } });
  };

  const sorted = useMemo(() => {
    const k = sort.key;
    return [...rows].sort((a, b) => {
      const va = a[k] ?? -Infinity;
      const vb = b[k] ?? -Infinity;
      const c = typeof va === 'string' || typeof vb === 'string' ? String(va).localeCompare(String(vb)) : (va as number) - (vb as number);
      return sort.desc ? -c : c;
    });
  }, [rows, sort]);

  const label = (key: string) => cols.find((c) => c.cle === key);
  const regionName = (code: string) => world.regionNames[code] ?? code;

  return (
    <Panel title="Explorer" kind="Almanach" subtitle="96 départements, données brutes des sources ouvertes" onClose={() => { setHighlight([]); openPanel(null); }} wide>
      <Section title="Nuage de points">
        <div className="row">
          <label>X <select value={x} onChange={(e) => setX(e.target.value)}>{cols.map((c) => <option key={c.cle} value={c.cle}>{c.label}</option>)}</select></label>
          <label>Y <select value={y} onChange={(e) => setY(e.target.value)}>{cols.map((c) => <option key={c.cle} value={c.cle}>{c.label}</option>)}</select></label>
        </div>
        <Scatter rows={rows} x={x} y={y} xLabel={label(x)?.label ?? x} yLabel={label(y)?.label ?? y} highlight={highlight} onPick={focus} regionName={regionName} />
      </Section>
      <Section title="Tableau" aside={<small>cliquez une ligne pour la situer sur la carte</small>}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th onClick={() => setSort({ key: 'nom', desc: !sort.desc })}>Département</th>
                {cols.map((c) => (
                  <th key={c.cle} title={`${c.unite} — ${c.source}`} onClick={() => setSort({ key: c.cle, desc: sort.key === c.cle ? !sort.desc : true })}>
                    {c.label} {sort.key === c.cle ? (sort.desc ? '↓' : '↑') : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => (
                <tr key={r.code} className={highlight.includes(r.code) ? 'highlight' : ''} onClick={() => focus(r.code)}>
                  <td>
                    <i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 4, marginRight: 6, background: hex(FACTION_COLORS[r.reg] ?? 0x888888) }} />
                    {r.code} {r.nom}
                  </td>
                  {cols.map((c) => {
                    const v = num(r, c.cle);
                    return <td key={c.cle}>{v === null ? '—' : c.unite === '%' ? fmt(v, 1) : compact(v)}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </Panel>
  );
}

interface ScatterProps {
  rows: Row[];
  x: string;
  y: string;
  xLabel: string;
  yLabel: string;
  highlight: string[];
  onPick: (code: string) => void;
  regionName: (code: string) => string;
}

function Scatter({ rows, x, y, xLabel, yLabel, highlight, onPick, regionName }: ScatterProps) {
  const [hover, setHover] = useState<Row | null>(null);
  const points = rows.flatMap((r) => {
    const vx = num(r, x);
    const vy = num(r, y);
    return vx === null || vy === null ? [] : [{ r, vx, vy }];
  });
  const scale = (vals: number[]) => {
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const log = min > 0 && max / min > 50;
    const f = log ? Math.log10 : (v: number) => v;
    const lo = f(min);
    const span = f(max) - lo || 1;
    return { t: (v: number) => (f(v) - lo) / span, min, max, log };
  };
  if (points.length < 2) return <p className="muted">Pas assez de données.</p>;
  const sx = scale(points.map((p) => p.vx));
  const sy = scale(points.map((p) => p.vy));
  const px = (v: number) => PAD + sx.t(v) * (W - PAD - 12);
  const py = (v: number) => H - PAD - sy.t(v) * (H - PAD - 12);
  const r = correlation(points.map((p) => (sx.log ? Math.log10(p.vx) : p.vx)), points.map((p) => (sy.log ? Math.log10(p.vy) : p.vy)));
  return (
    <>
      <svg className="scatter" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${yLabel} en fonction de ${xLabel}`}>
        <line x1={PAD} y1={H - PAD} x2={W - 8} y2={H - PAD} stroke="var(--border)" />
        <line x1={PAD} y1={8} x2={PAD} y2={H - PAD} stroke="var(--border)" />
        <text x={W - 8} y={H - 12} textAnchor="end" fill="var(--muted)" fontSize="12">{xLabel}{sx.log ? ' (log)' : ''} : {compact(sx.min)} → {compact(sx.max)}</text>
        <text x={12} y={14} fill="var(--muted)" fontSize="12">{yLabel}{sy.log ? ' (log)' : ''} : {compact(sy.min)} → {compact(sy.max)}</text>
        {points.map(({ r: row, vx, vy }) => {
          const on = highlight.includes(row.code);
          return (
            <circle
              key={row.code}
              cx={px(vx)}
              cy={py(vy)}
              r={on ? 8 : 5}
              fill={hex(FACTION_COLORS[row.reg] ?? 0x888888)}
              fillOpacity={on ? 1 : 0.75}
              stroke={on ? '#fff' : 'none'}
              onMouseEnter={() => setHover(row)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onPick(row.code)}
            />
          );
        })}
      </svg>
      <p className="effects">
        {hover
          ? `${hover.code} ${hover.nom} (${regionName(hover.reg)}) — X ${compact(num(hover, x) ?? 0)}, Y ${compact(num(hover, y) ?? 0)}`
          : `Corrélation de Pearson : r = ${fmt(r, 2)} · couleur = région`}
      </p>
    </>
  );
}
