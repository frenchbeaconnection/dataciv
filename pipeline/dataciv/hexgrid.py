"""Géométrie hexagonale « pointe en haut » en coordonnées axiales (q, r), en mètres Lambert-93."""
from __future__ import annotations

import math

import numpy as np

SQRT3 = math.sqrt(3.0)


class HexLayout:
    def __init__(self, spacing_m: float, origin: tuple[float, float] = (0.0, 0.0)):
        self.spacing = spacing_m
        self.size = spacing_m / SQRT3
        self.ox, self.oy = origin

    def center(self, q, r):
        q = np.asarray(q, dtype=float)
        r = np.asarray(r, dtype=float)
        x = self.ox + self.size * SQRT3 * (q + r / 2.0)
        y = self.oy + self.size * 1.5 * r
        return x, y

    def corners(self, q: int, r: int) -> list[tuple[float, float]]:
        cx, cy = self.center(q, r)
        pts = []
        for i in range(6):
            angle = math.radians(60 * i - 30)
            pts.append((float(cx) + self.size * math.cos(angle), float(cy) + self.size * math.sin(angle)))
        return pts

    def locate(self, x, y):
        """Case contenant chaque point (arrondi cubique)."""
        px = (np.asarray(x, dtype=float) - self.ox) / self.size
        py = (np.asarray(y, dtype=float) - self.oy) / self.size
        fq = SQRT3 / 3.0 * px - py / 3.0
        fr = 2.0 / 3.0 * py
        fs = -fq - fr
        rq, rr, rs = np.round(fq), np.round(fr), np.round(fs)
        dq, dr, ds = np.abs(rq - fq), np.abs(rr - fr), np.abs(rs - fs)
        fix_q = (dq > dr) & (dq > ds)
        fix_r = ~fix_q & (dr > ds)
        rq = np.where(fix_q, -rr - rs, rq)
        rr = np.where(fix_r, -rq - rs, rr)
        return rq.astype(int), rr.astype(int)

    def area(self) -> float:
        return 1.5 * SQRT3 * self.size ** 2


NEIGHBORS = [(1, 0), (1, -1), (0, -1), (-1, 0), (-1, 1), (0, 1)]
