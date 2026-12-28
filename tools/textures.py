"""Makes the game's texture files from Poly Haven's 1K maps.

    python3 -I tools/textures.py <folder with the *_1k.jpg maps> textures

Each surface gives two files. "<name>.webp" is its colour. "<name>-relief.jpg" holds the slope of
the surface in red and green, and in blue the height (ground, roofs) or how much paint is left (walls).
"""

import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

SRC, OUT = map(Path, sys.argv[1:3])
# name: (Poly Haven asset, colour size, relief size, kind)
SURFACES = {
    "cobble": ("patterned_cobblestone", 1024, 1024, "ground"),
    "slab": ("large_grey_tiles", 1024, 1024, "ground"),
    "asphalt": ("asphalt_04", 1024, 512, "ground"),
    "gravel": ("gravel_floor_02", 512, 512, "ground"),
    "roof": ("clay_roof_tiles_02", 1024, 1024, "ground"),
    "plaster": ("red_plaster_weathered", 1024, 512, "tint"),
    "peel": ("rough_plaster_broken", 1024, 1024, "tint"),
    "brick": ("damaged_plaster", 1024, 1024, "brick"),
}


def read(asset, kind, mode="RGB"):
    return Image.open(SRC / f"{asset}_{kind}_1k.jpg").convert(mode).resize((1024, 1024))


def array(image):
    return np.asarray(image, np.float32) / 255


def picture(a):
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))


for name, (asset, size, relief_size, kind) in ([] if len(sys.argv) > 3 else SURFACES.items()):
    color = array(read(asset, "diff")) ** 2.2
    color *= 0.35 + 0.65 * array(read(asset, "ao", "L"))[..., None]  # dark joints and cracks
    height = array(read(asset, "disp", "L"))
    low, high = np.percentile(height, [2, 98])
    blue = np.clip((height - low) / max(high - low, 1e-3), 0, 1)
    if kind == "tint":  # keep the stains, drop the colour: the game paints each house itself
        color = color / color.mean((0, 1)) * 0.4
        color = color * 0.5 + color.mean(2, keepdims=True) * 0.5
    if kind == "brick":  # where the plaster is gone, the brick keeps its own colour
        red = array(read(asset, "diff").filter(ImageFilter.GaussianBlur(1.5)))
        blue = 1 - np.clip((red[..., 0] - red[..., 2] - 0.17) / 0.1, 0, 1)
    slope = array(read(asset, "nor_gl"))
    picture(color ** (1 / 2.2)).resize((size, size), Image.LANCZOS).save(
        OUT / f"{name}.webp", quality=80, method=6
    )
    relief = picture(np.dstack([slope[..., 0], slope[..., 1], blue])).resize(
        (relief_size, relief_size), Image.LANCZOS
    )
    relief.save(OUT / f"{name}-relief.jpg", quality=80, subsampling=0, optimize=True)

# Close-up detail for things that get their colour from the game: one surface per colour channel, middle grey = unchanged.
# python3 -I tools/textures.py <folder> textures detail
DETAIL = {
    "detail-a": [
        ("blue_painted_planks", 1, 0.8),
        ("dark_wood", 1, 0.7),
        ("concrete_floor_worn_001", 0, 0.9),
    ],  # boards, wood grain, stone
    "detail-b": [("green_metal_rust", 0, 1.1), ("caban", 0, 1.6), ("bark_platanus", 0, 0.9)],
}  # painted metal, cloth, bark
if len(sys.argv) > 3:
    for name, parts in DETAIL.items():
        layers = []
        for asset, turn, strength in parts:
            a = (array(read(asset, "diff")) ** 2.2).mean(2)
            a = a * (0.4 + 0.6 * array(read(asset, "ao", "L")))
            a = np.rot90(a) if turn else a
            layers.append(0.5 * (a / np.median(a)) ** strength)
        picture(np.dstack(layers)).resize((1024, 1024), Image.LANCZOS).save(
            OUT / f"{name}.jpg", quality=82, subsampling=0, optimize=True
        )
