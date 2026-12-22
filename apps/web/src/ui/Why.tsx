import type { Cause } from '@dataciv/engine';
import { useState, type ReactNode } from 'react';
import { fmt } from './format';

interface WhyProps {
  causes: Cause[];
  children: ReactNode;
  title?: string;
  digits?: number;
}

/** Infobulle « Pourquoi ? » : décompose une valeur en causes (survol ou toucher). */
export function Why({ causes, children, title = 'Pourquoi ?', digits = 1 }: WhyProps) {
  const [open, setOpen] = useState(false);
  const shown = causes.filter((c) => Math.abs(c.value) >= 0.05);
  if (!shown.length) return <>{children}</>;
  const total = shown.reduce((s, c) => s + c.value, 0);
  return (
    <span
      className="why"
      tabIndex={0}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onClick={(e) => {
        e.stopPropagation();
        setOpen((o) => !o);
      }}
    >
      {children}
      {open && (
        <span className="why-popover" role="tooltip">
          <strong>{title}</strong>
          {shown.map((c, i) => (
            <span key={i} className="why-row">
              <span>{c.label}</span>
              <span className={c.value < 0 ? 'neg' : 'pos'}>
                {c.value > 0 ? '+' : ''}
                {fmt(c.value, digits)}
              </span>
            </span>
          ))}
          <span className="why-row why-total">
            <span>Total</span>
            <span>{fmt(total, digits)}</span>
          </span>
        </span>
      )}
    </span>
  );
}
