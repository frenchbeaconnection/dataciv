import numpy as np

from dataciv.common import parent_commune
from dataciv.hexgrid import NEIGHBORS, HexLayout


def test_center_roundtrip():
    layout = HexLayout(15000)
    q = np.array([-150, 0, 3, 40])
    r = np.array([466, 0, -2, 500])
    x, y = layout.center(q, r)
    rq, rr = layout.locate(x, y)
    assert (rq == q).all() and (rr == r).all()


def test_neighbors_are_one_spacing_apart():
    layout = HexLayout(15000)
    x0, y0 = layout.center(10, 20)
    for dq, dr in NEIGHBORS:
        x, y = layout.center(10 + dq, 20 + dr)
        assert abs(np.hypot(x - x0, y - y0) - 15000) < 1e-6


def test_points_near_corner_stay_in_hex():
    layout = HexLayout(15000)
    for cx, cy in layout.corners(5, 5):
        x0, y0 = layout.center(5, 5)
        q, r = layout.locate(np.array([x0 + 0.9 * (cx - x0)]), np.array([y0 + 0.9 * (cy - y0)]))
        assert (q[0], r[0]) == (5, 5)


def test_arrondissements():
    assert parent_commune("75112") == "75056"
    assert parent_commune("13203") == "13055"
    assert parent_commune("69383") == "69123"
    assert parent_commune("31555") == "31555"
