export type RGB = [number, number, number];

export function parseHex(hex: string): RGB;
export function mix(a: RGB, b: RGB, t: number): RGB;
export function shade(c: RGB, k: number): RGB;
