"""Repair the shared Raider sculpts from measured attachment transforms."""
import json
from pathlib import Path
from model_assembly import connected_parts, repair_model

ROOT = Path(__file__).resolve().parents[1]
MARKER = 'hereticNavalAssemblyV1'


def repair(key, spec):
    return repair_model(ROOT / 'models3d' / (key + '.js'), spec, MARKER)


if __name__ == '__main__':
    manifest = json.loads((ROOT / 'tools' / 'naval-raider-joints.json').read_text())
    for key, spec in manifest['repairs'].items():
        repair(key, spec)
