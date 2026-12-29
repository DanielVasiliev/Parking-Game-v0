#!/bin/sh
# Puts everything the game needs, and nothing else, into dist/parking-game.zip
set -e
cd "$(dirname "$0")/.."
mkdir -p dist
rm -f dist/parking-game.zip
python3 - <<'PY'
import pathlib, zipfile
files = [pathlib.Path('index.html'), pathlib.Path('style.css'), pathlib.Path('CHANGELOG.md'), pathlib.Path('LICENSE.md')] + [f for d in ('js', 'lib', 'models', 'sounds', 'textures') for f in sorted(pathlib.Path(d).rglob('*')) if f.is_file()]
with zipfile.ZipFile('dist/parking-game.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for f in files: z.write(f)
print(len(files), 'files,', round(pathlib.Path('dist/parking-game.zip').stat().st_size/1e6, 1), 'MB: dist/parking-game.zip')
PY
