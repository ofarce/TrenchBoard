"""Apply the corrections confirmed by the complete sculpture audit.

Run after the earlier New Antioch and Naval repair passes when rebuilding assets.
Unlisted assets are intentionally left unchanged.
"""
import json
from pathlib import Path
from model_assembly import connected_parts, repair_model

ROOT = Path(__file__).resolve().parents[1]
MARKER = 'globalModelAssemblyV1'


def repair(key, spec):
    return repair_model(ROOT / 'models3d' / (key + '.js'), spec, MARKER)


if __name__ == '__main__':
    manifest = json.loads((ROOT / 'tools' / 'all-model-joints.json').read_text())
    for key, spec in manifest['repairs'].items():
        repair(key, spec)

    recheck = json.loads((ROOT / 'tools' / 'recheck-model-joints.json').read_text())
    for key, spec in recheck['repairs'].items():
        repair_model(ROOT / 'models3d' / (key + '.js'), spec, 'modelRecheckAssemblyV1')

    oblique = json.loads((ROOT / 'tools' / 'oblique-model-joints.json').read_text())
    for key, spec in oblique['repairs'].items():
        repair_model(ROOT / 'models3d' / (key + '.js'), spec, 'modelObliqueAssemblyV1')
