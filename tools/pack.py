"""Packs a model made by the other tools for the web: the same bytes as text in a .json, because hosts may not serve .bin files to the public.
python tools/pack.py models/saloon.bin   ->   models/saloon.json (then the .bin can go)"""

import base64, json, pathlib, sys

for name in sys.argv[1:]:
    p = pathlib.Path(name)
    p.with_suffix(".json").write_text(
        json.dumps(
            {
                "about": f'3D model "{p.stem}", see SOURCES.md',
                "base64": base64.b64encode(p.read_bytes()).decode(),
            }
        )
    )
