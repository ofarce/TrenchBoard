#!/usr/bin/env python3
"""Regroupe sounds/manifest.json et les fichiers audio qu'il cite dans sounds/sounds.js.

Le jeu se lance en double-cliquant sur index.html (file://) : le navigateur y interdit fetch()
sur les fichiers locaux, mais charge sans problème un <script>. sounds.js contient donc le
manifeste et chaque fichier audio encodé en base64 ; sfx.js le charge au premier geste.

À relancer après chaque modification de sounds/ :  python3 tools/build-sounds.py
"""
import base64, json, os, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sounds')
man = json.load(open(os.path.join(ROOT, 'manifest.json'), encoding='utf-8'))
files, missing = {}, []
for k, e in man.items():
    if k.startswith('_'): continue
    for f in (e['files'] if isinstance(e, dict) else e):
        p = os.path.join(ROOT, f)
        if not os.path.isfile(p): missing.append(f); continue
        if f not in files: files[f] = base64.b64encode(open(p, 'rb').read()).decode('ascii')
if missing: sys.exit('Fichiers absents : ' + ', '.join(missing))
man = {k: v for k, v in man.items() if not k.startswith('_')}
with open(os.path.join(ROOT, 'sounds.js'), 'w', encoding='utf-8') as out:
    out.write('// Généré par tools/build-sounds.py à partir de sounds/manifest.json : ne pas modifier à la main.\n')
    out.write('window.SFX_BANK = {manifest:' + json.dumps(man, ensure_ascii=True, separators=(',', ':')) + ',\ndata:{\n')
    out.write(',\n'.join(json.dumps(f) + ':"' + b + '"' for f, b in files.items()))
    out.write('}};\n')
print(f'sounds/sounds.js : {len(man)} sons, {len(files)} fichiers, {os.path.getsize(os.path.join(ROOT, "sounds.js")) // 1024} Ko')
