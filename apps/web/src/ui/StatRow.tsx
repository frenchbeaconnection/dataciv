import type { Cause } from '@dataciv/engine';
import type { ReactNode } from 'react';
import { Why } from './Why';

interface StatRowProps {
  label: ReactNode;
  value: ReactNode;
  causes?: Cause[];
  hint?: ReactNode;
  tone?: 'pos' | 'neg' | 'warn';
}

/** Ligne libellé / valeur, avec décomposition « Pourquoi ? » optionnelle. */
export function StatRow({ label, value, causes, hint, tone }: StatRowProps) {
  const v = <span className={`stat-value${tone ? ` ${tone}` : ''}`}>{value}</span>;
  return (
    <div className="stat-row">
      <span className="stat-label">
        {label}
        {hint && <small className="muted"> {hint}</small>}
      </span>
      {causes ? <Why causes={causes}>{v}</Why> : v}
    </div>
  );
}

/** Barre horizontale proportionnelle (main-d'œuvre, parts, jauges). */
export function Bar({ value, max = 1, color = 'var(--gold)', label }: { value: number; max?: number; color?: string; label?: ReactNode }) {
  return (
    <div className="bar" title={typeof label === 'string' ? label : undefined}>
      <div className="bar-fill" style={{ width: `${Math.max(0, Math.min(100, (value / (max || 1)) * 100))}%`, background: color }} />
      {label && <span className="bar-label">{label}</span>}
    </div>
  );
}

/** Mini-courbe SVG d'une série temporelle. */
export function Sparkline({ values, color = 'var(--gold-bright)', height = 36 }: { values: number[]; color?: string; height?: number }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${height - ((v - min) / span) * (height - 4) - 2}`).join(' ');
  return (
    <svg className="sparkline" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" height={height}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
