import { formatNumber } from '@dataciv/engine';

export const fmt = formatNumber;

export function compact(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e6) return `${formatNumber(n / 1e6, 1)} M`;
  if (a >= 1e4) return `${formatNumber(n / 1e3, 0)} k`;
  return formatNumber(n, a < 10 ? 1 : 0);
}

export function pct(n: number, digits = 0): string {
  return `${formatNumber(n * 100, digits)} %`;
}

export const YIELD_ICONS: Record<string, string> = {
  food: '🌾', production: '⚙️', gold: '💰', science: '🔬', culture: '🎭', faith: '⛪',
};
