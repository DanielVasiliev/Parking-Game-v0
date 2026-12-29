#!/usr/bin/env python3
"""Makes browsers load the newest version of the game. GitHub Pages runs this on the copy it is about to serve:

    python3 tools/stamp.py _site

A browser may keep a file for ten minutes without asking again. So each script, style, model, sound and texture gets a
mark made from what is in it: js/game/game.js?1a2b3c4d. A changed file has a new address and is loaded again, all others
are not. An import map in the page tells the browser the marked address of every script that another script imports, and
a list of all of them lets it load them at once instead of finding one after the other.
The page itself has no mark, so on the start screen it asks once which version is the newest, and reloads if it is older.
"""

import hashlib, json, pathlib, re, sys

site = pathlib.Path(sys.argv[1])
mark = lambda path: hashlib.sha256((site / path).read_bytes()).hexdigest()[:8]
version = int(re.search(r"VERSION = (\d+)", (site / "js/version.js").read_text())[1])

marks = {
    f.relative_to(site).as_posix(): ""
    for d in ("models", "sounds", "textures")
    for f in sorted((site / d).rglob("*"))
    if f.is_file() and f.suffix != ".md"
}
marks = {path: mark(path) for path in ["CHANGELOG.md", *marks]}
(site / "version.txt").write_text(f"{version}\n")
(site / "js/version.js").write_text(f"""window.VERSION = {version};
(() => {{
  const marks = {json.dumps(marks, separators=(',', ':'))};
  window.fresh = url => marks[url] ? url+'?'+marks[url] : url;
  // Once for each new version, and never after the first drive has begun.
  fetch('version.txt?'+Date.now(), {{ cache: 'no-store' }}).then(r => r.ok ? r.text() : 0).then(n => {{
    if (!(+n > window.VERSION) || !document.getElementById('bar').hidden || sessionStorage.getItem('newest') === n) return;
    sessionStorage.setItem('newest', n); location.reload();
  }}).catch(() => {{}});
}})();
""")

MAIN = "js/game/game.js"  # the script that imports all others
modules = [
    f.relative_to(site).as_posix()
    for f in sorted((site / "js").rglob("*.js"))
    if f.name != "version.js"
]
imports = {f"./{path}": f"./{path}?{mark(path)}" for path in modules if path != MAIN}
preloads = "\n".join(f'<link rel="modulepreload" href="{url}">' for url in imports.values())
import_map = f'<script type="importmap">{json.dumps({"imports": imports})}</script>'

page = (site / "index.html").read_text()
page, n = re.subn(
    r'(src|href)="((?:js/[\w/-]+\.js)|style\.css)"',
    lambda m: f'{m[1]}="{m[2]}?{mark(m[2])}"',
    page,
)
# The map has to come before the first module the browser hears of.
page, heads = re.subn(r"</head>", lambda m: f"{import_map}\n{preloads}\n</head>", page)
assert n == 3 and heads == 1 and len(modules) > 50, "The page looks different: check tools/stamp.py"
(site / "index.html").write_text(page)
print("Version", version, "-", len(modules), "scripts and", len(marks), "other files marked")
