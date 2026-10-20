"""Repair the embedded modular MHI meshes; no original STL files required.

The original export centred every print part on (500, 500), then only
adjusted its height. Restore the lateral/depth offsets of those parts.
Run once on the original assets; already repaired files are skipped.
"""
import base64
import json
from pathlib import Path
import re
import struct

ROOT = Path(__file__).resolve().parents[1]
# Connected component vertex counts identify the parts in the original exports.
# Coordinates are millimetres in the GLB's Y-up frame, facing +Z.
OFFSETS = {
    'mhi_mg': {609: (0, -2, 0), 831: (0, 13, -13),
               1450: (-14, 3, 1), 3873: (14, 3, 9)},
    'mhi_polearm': {596: (0, -2, 0), 899: (0, 13, -13),
                    1693: (-14, 2, 3), 1573: (14, 2, 3),
                    1478: (0, 0, 12)},
    'mhi_hammer': {537: (0, -2, 0), 803: (0, 13, -15),
                   1578: (14, 4, 1), 780: (21, 1, 6),
                   2898: (-19, 3, 8)},
}


def repair(key, offsets):
    path = ROOT / 'models3d' / (key + '.js')
    source = path.read_text()
    match = re.search(r'[\'"](Z2xUR[^\'\"]+)', source)
    glb = base64.b64decode(match[1])
    json_length = struct.unpack_from('<I', glb, 12)[0]
    doc = json.loads(glb[20:20 + json_length])
    if doc['asset'].get('extras', {}).get('mhiAssemblyRepaired'):
        return
    data = bytearray(glb[28 + json_length:])
    primitive = doc['meshes'][0]['primitives'][0]
    accessor = doc['accessors'][primitive['attributes']['POSITION']]
    view = doc['bufferViews'][accessor['bufferView']]
    start = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
    positions = list(struct.iter_unpack('<fff', data[start:start + view['byteLength']]))
    indices = doc['accessors'][primitive['indices']]
    iview = doc['bufferViews'][indices['bufferView']]
    assert indices['componentType'] == 5123
    triangles = struct.unpack_from('<' + 'H' * indices['count'], data, iview['byteOffset'])
    parents = list(range(len(positions)))

    def root(i):
        while parents[i] != i:
            parents[i] = parents[parents[i]]
            i = parents[i]
        return i

    for i in range(0, len(triangles), 3):
        a, b, c = map(root, triangles[i:i + 3])
        parents[b] = parents[c] = a
    parts = {}
    for i in range(len(positions)):
        parts.setdefault(root(i), []).append(i)
    assert set(offsets).issubset({len(part) for part in parts.values()})
    for part in parts.values():
        offset = offsets.get(len(part), (0, 0, 0))
        normal_view = doc['bufferViews'][doc['accessors'][primitive['attributes']['NORMAL']]['bufferView']]
        normal_start = normal_view.get('byteOffset', 0)
        for i in part:
            if key == 'mhi_polearm' and len(part) == 1478:
                # Two hands were exported on a vertical shaft. Lay the shaft
                # across the figure so both grips meet the extended arms.
                x, y, z = positions[i]
                positions[i] = (500 - (y - 25), 32 + (x - 500), z)
                nx, ny, nz = struct.unpack_from('<fff', data, normal_start + i * 12)
                struct.pack_into('<fff', data, normal_start + i * 12, -ny, nx, nz)
            positions[i] = tuple(positions[i][axis] + offset[axis] for axis in range(3))
            struct.pack_into('<fff', data, start + i * 12, *positions[i])
            positions[i] = struct.unpack_from('<fff', data, start + i * 12)
    # Keep accessor bounds consistent with the corrected vertices.
    accessor['min'] = [min(p[a] for p in positions) for a in range(3)]
    accessor['max'] = [max(p[a] for p in positions) for a in range(3)]
    doc['asset']['extras'] = {'mhiAssemblyRepaired': True}
    encoded = json.dumps(doc, separators=(',', ':')).encode()
    encoded += b' ' * (-len(encoded) % 4)
    result = (struct.pack('<4sII', b'glTF', 2, 28 + len(encoded) + len(data))
              + struct.pack('<I4s', len(encoded), b'JSON') + encoded
              + struct.pack('<I4s', len(data), b'BIN\0') + data)
    path.write_text(source[:match.start(1)] + base64.b64encode(result).decode() + source[match.end(1):])
    print('Repaired', key)


if __name__ == '__main__':
    for key, offsets in OFFSETS.items():
        repair(key, offsets)
