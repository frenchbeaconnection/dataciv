export const COVER: {
  NONE: 0;
  DECIDUOUS: 1;
  EVERGREEN: 2;
  MIXED: 3;
  SCRUB: 4;
  GRASS: 5;
  PASTURE: 6;
  CROP: 7;
  WETLAND: 8;
  URBAN: 9;
  BARREN: 10;
  ICE: 11;
};

export const DEFAULT_TABLES: {
  cover: { id: number; key: string; name: string; color?: string }[];
};
