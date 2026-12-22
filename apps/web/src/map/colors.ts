/** Couleurs des 13 factions (régions métropolitaines). */
export const FACTION_COLORS: Record<string, number> = {
  '11': 0x3b5bdb, '24': 0x7048e8, '27': 0xe8590c, '28': 0x1098ad, '32': 0xf59f00, '44': 0x2f9e44,
  '52': 0x0ca678, '53': 0x1c7ed6, '75': 0xc2255c, '76': 0xe03131, '84': 0x5c940d, '93': 0xf08c00, '94': 0xae3ec9,
};

export const TERRAIN_COLORS: Record<string, number> = {
  plaine: 0xc9c27a, prairie: 0x8fbf5a, foret: 0x3d7a3a, garrigue: 0xb7a46a,
  marais: 0x6c9a8b, urbain: 0x9a8f88, montagne: 0x8a7d70,
};

export const TERRAIN_LABELS: Record<string, string> = {
  plaine: 'Plaine cultivée', prairie: 'Prairie', foret: 'Forêt', garrigue: 'Garrigue',
  marais: 'Marais', urbain: 'Zone urbaine', montagne: 'Montagne',
};

export function hex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

export function mix(a: number, b: number, t: number): number {
  const ch = (c: number, s: number) => (c >> s) & 255;
  const m = (s: number) => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * t) << s;
  return m(16) | m(8) | m(0);
}

/** Interpolation dans une rampe de couleurs, t entre 0 et 1. */
export function ramp(stops: number[], t: number): number {
  const x = Math.max(0, Math.min(1, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  return mix(stops[i], stops[i + 1], x - i);
}

export const RAMPS = {
  relief: [0x4f8f4a, 0xbfc77a, 0xb08a5a, 0x8a6a55, 0xf2f2f2],
  viridis: [0x440154, 0x3b528b, 0x21918c, 0x5ec962, 0xfde725],
  chaleur: [0xfff3bf, 0xffa94d, 0xe8590c, 0x862e9c],
  bleu: [0xe7f5ff, 0x74c0fc, 0x1971c2, 0x0b2e59],
  culture: [0x2b1d3a, 0x862e9c, 0xe64980, 0xffd43b],
};

export const PALETTE = [
  0x4dabf7, 0xff922b, 0x845ef7, 0x51cf66, 0xfcc419, 0x20c997, 0xf06595, 0xa9e34b,
  0xff6b6b, 0x74c0fc, 0xadb5bd, 0x63e6be, 0xe599f7,
];
