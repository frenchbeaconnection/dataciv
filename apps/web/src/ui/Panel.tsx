import type { CSSProperties, ReactNode } from 'react';

interface PanelProps {
  title: ReactNode;
  subtitle?: ReactNode;
  kind?: string;
  accent?: string;
  onClose?: () => void;
  wide?: boolean;
  children: ReactNode;
}

/** Panneau latéral sur grand écran, tiroir en bas d'écran sur mobile. */
export function Panel({ title, subtitle, kind, accent, onClose, wide, children }: PanelProps) {
  return (
    <aside className={`panel${wide ? ' panel-wide' : ''}`}>
      <div className="sheet-grip" aria-hidden />
      <header className="panel-header">
        <span className="stripe" style={accent ? ({ background: accent } as CSSProperties) : undefined} />
        <div>
          {kind && <div className="cp-kind">{kind}</div>}
          <h2>{title}</h2>
          {subtitle && <p className="muted">{subtitle}</p>}
        </div>
        {onClose && (
          <button className="icon-btn" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        )}
      </header>
      <div className="panel-body">{children}</div>
    </aside>
  );
}

export function Section({ title, children, aside }: { title: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="section">
      <h3>
        <span>{title}</span>
        {aside}
      </h3>
      {children}
    </section>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: [T, string][]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map(([id, label]) => (
        <button key={id} role="tab" aria-selected={value === id} className={value === id ? 'active' : ''} onClick={() => onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}
