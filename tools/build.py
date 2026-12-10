#!/usr/bin/env python3
"""Régénère compendium.js comme `node build.js`, pour les machines sans Node.js : python3 tools/build.py

La sortie doit être identique octet pour octet à celle de build.js ; garder les deux scripts synchronisés.
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def read(name):
    path = os.path.join(ROOT, 'scrape', name)
    if not os.path.exists(path):
        return ''
    with open(path, encoding='utf-8', newline='') as handle:
        return handle.read().replace('\r', '')


def js_string(text):
    # JSON.stringify : mêmes échappements que json.dumps sans ASCII forcé, sauf les substituts isolés (absents des données).
    return json.dumps(text, ensure_ascii=False)


main = read('comp2.txt').strip()
models = '\n'.join(line for line in read('comp_old.txt').split('\n') if line.startswith('M|'))
parts = [main, models, read('merc.txt').strip(), read('extra.txt').strip(), read('actions.txt').strip(), read('court3.txt').strip()]
out = '// Généré par build.js à partir des données du compendium trench-companion.com\nconst COMP_TXT = ' + js_string('\n'.join(parts)) + ';\n'
with open(os.path.join(ROOT, 'compendium.js'), 'w', encoding='utf-8', newline='') as handle:
    handle.write(out)
print('compendium.js', len(out))
