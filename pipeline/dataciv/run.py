"""Point d'entrée : `python -m dataciv.run` télécharge, agrège, traduit et exporte."""
from __future__ import annotations

from . import aggregate, export, translate
from .common import log


def main() -> None:
    world = aggregate.build()
    tiles = world.tiles
    ter = translate.terrain(tiles)
    yields = translate.tile_yields(tiles, ter)
    cities, owner, nat_workforce = translate.cities(world, tiles)
    wonders = translate.wonders(world, tiles, owner)
    deps = translate.departements(world, tiles)
    export.write(world, tiles, ter, yields, owner, cities, wonders, deps, nat_workforce)
    log("terminé")


if __name__ == "__main__":
    main()
