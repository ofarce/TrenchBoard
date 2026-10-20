"""Restore attachment positions in New Antioch's embedded modular GLBs.

Run with Python 3 from any directory. Only named connected components move;
triangle topology is preserved; rotated parts also rotate their normals. The asset marker makes
repeat runs safe. Counts identify parts of these specific decimated exports.
"""
import base64
import json
import math
from pathlib import Path
import re
import struct

ROOT = Path(__file__).resolve().parents[1]
MARKER = 'newAntiochAssemblyV1'
# Component vertex count: translation in millimetres, in the Y-up GLB frame.
OFFSETS = {
    'engineer': {2916: (7, 2, 0), 1100: (-7, 17, 6)},
    'yeoman2_1': {876: (0, -.8, 0)},
    'yeoman2_2': {832: (0, -.9, 0)},
    'yeoman2_3': {1943: (0, -.8, 0)},
    'yeoman2_4': {1171: (0, -1.5, -1.6)},
    'shock_1': {1724: (0, 7.5, 0), 4625: (0, 2, 0)},
    'shock_2': {4240: (.9, 2.5, 2)},
    'shock_3': {3716: (-3, 14, 0)},
    'shock_4': {3061: (8, 0, 0)},
    'mhi_mg': {831: (0, 0, 1), 609: (.6, 0, -.5)},
    'mhi_polearm': {1693: (1.7, 0, 0), 1573: (-1.5, 0, 0),
                    596: (0, -1.5, 0)},
    'mhi_hammer': {803: (0, 0, 4)},
    'hl_heavy_1': {606: (-.4, -.6, -1.3), 5263: (0, 2, 0)},
    'hl_heavy_2': {745: (0, -2.8, -2.5), 3410: (0, 30, 0)},
    'hl_heavy_3': {1582: (-.5, -.5, -2.5), 4236: (0, 5, 0)},
    'hl_heavy_4': {995: (.4, -3, -2), 3625: (3, 24.5, 1)},
    'hl_lieutenant': {3434: (0, 17, 0)},
    'hl_engineer': {2667: (7, 2, 0), 2649: (-7, 2, 0)},
    'hl_shock_1': {3084: (2.4, 21, -2)},
    'hl_shock_2': {3250: (0, 14, 0)},
    'hl_shock_3': {5310: (0, 4, 0)},
    'hl_yeoman_1': {4815: (.6, .7, .7)},
    'hl_yeoman_2': {4338: (.3, 2, 0)},
    'hl_yeoman_3': {4472: (.4, 1.5, .6)},
    'hl_yeoman_4': {3038: (.9, 1, -.1)},
    'hl_yeoman_5': {3993: (-.8, 1, -.4)},
    'hl_cleric': {3946: (.8, -7.8, 0)},
    'hl_sniper': {5012: (-.4, 1.5, 0)},
}


def connected_parts(count, indices):
    parents = list(range(count))

    def root(i):
        while parents[i] != i:
            parents[i] = parents[parents[i]]
            i = parents[i]
        return i

    for i in range(0, len(indices), 3):
        a, b, c = map(root, indices[i:i + 3])
        parents[b] = parents[c] = a
    parts = {}
    for i in range(count):
        parts.setdefault(root(i), []).append(i)
    return list(parts.values())


def repair(key, offsets, *, matrices=None, marker=MARKER):
    path = ROOT / 'models3d' / (key + '.js')
    source = path.read_text()
    match = re.search(r"['\"](Z2xUR[^'\"]+)", source)
    glb = base64.b64decode(match[1])
    length = struct.unpack_from('<I', glb, 12)[0]
    doc = json.loads(glb[20:20 + length])
    extras = doc['asset'].setdefault('extras', {})
    if extras.get(marker):
        return
    data = bytearray(glb[28 + length:])
    primitive = doc['meshes'][0]['primitives'][0]
    accessor = doc['accessors'][primitive['attributes']['POSITION']]
    view = doc['bufferViews'][accessor['bufferView']]
    start = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
    positions = list(struct.iter_unpack('<fff', data[start:start + accessor['count'] * 12]))
    index_accessor = doc['accessors'][primitive['indices']]
    index_view = doc['bufferViews'][index_accessor['bufferView']]
    fmt = {5123: 'H', 5125: 'I'}[index_accessor['componentType']]
    indices = struct.unpack_from('<' + fmt * index_accessor['count'], data,
                                 index_view.get('byteOffset', 0) + index_accessor.get('byteOffset', 0))
    parts = connected_parts(len(positions), indices)
    normal_accessor = doc['accessors'][primitive['attributes']['NORMAL']]
    normal_view = doc['bufferViews'][normal_accessor['bufferView']]
    normal_start = normal_view.get('byteOffset', 0) + normal_accessor.get('byteOffset', 0)
    for count, translation in offsets.items():
        candidates = [part for part in parts if len(part) == count]
        if len(candidates) != 1:
            raise ValueError(f'{key}: expected one component of {count} vertices')
        for i in candidates[0]:
            p = positions[i]
            if matrices is None and key == 'hl_yeoman_5' and count == 3993:
                # The torso is turned: rotate the paired arms around the
                # left shoulder instead of leaving the right shoulder in air.
                c, s = math.cos(math.radians(40)), math.sin(math.radians(40))
                x, y, z = p
                p = (3.5 + (x - 3.5)*c + (z - 6)*s, y,
                     6 - (x - 3.5)*s + (z - 6)*c)
                nx, ny, nz = struct.unpack_from('<fff', data, normal_start + i * 12)
                struct.pack_into('<fff', data, normal_start + i * 12, nx*c + nz*s, ny, -nx*s + nz*c)
            if matrices is not None:
                rotation = matrices[str(count)]['rotation']
                normal = struct.unpack_from('<fff', data, normal_start + i * 12)
                p = tuple(sum(rotation[a][b]*p[b] for b in range(3)) for a in range(3))
                normal = tuple(sum(rotation[a][b]*normal[b] for b in range(3)) for a in range(3))
                struct.pack_into('<fff', data, normal_start + i * 12, *normal)
            p = tuple(p[axis] + translation[axis] for axis in range(3))
            struct.pack_into('<fff', data, start + i * 12, *p)
            positions[i] = struct.unpack_from('<fff', data, start + i * 12)
    accessor['min'] = [min(p[a] for p in positions) for a in range(3)]
    accessor['max'] = [max(p[a] for p in positions) for a in range(3)]
    extras[marker] = True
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

    # These transforms align the actual mating faces, after the initial pass.
    joints = json.loads((ROOT / 'tools' / 'new-antioch-joints.json').read_text())
    for key, spec in joints.items():
        matrices = spec['components']
        repair(key, {int(count): pose['translation'] for count, pose in matrices.items()},
               matrices=matrices, marker='newAntiochAssemblyV2')
