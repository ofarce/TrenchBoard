"""Standard-library assembly repair for embedded, indexed GLB sculptures.

Preserves mesh topology and unrelated attributes, including interleaved layouts.
Only explicitly listed connected components are moved. Markers make reruns safe.
"""
import base64
import json
from pathlib import Path
import re
import struct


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


def repair_model(path, spec, marker):
    path = Path(path)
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

    def layout(index, element_size):
        accessor = doc['accessors'][index]
        view = doc['bufferViews'][accessor['bufferView']]
        return (accessor, view.get('byteOffset', 0) + accessor.get('byteOffset', 0),
                view.get('byteStride', element_size))

    positions, start, stride = layout(primitive['attributes']['POSITION'], 12)
    normals, normal_start, normal_stride = layout(primitive['attributes']['NORMAL'], 12)
    assert positions['componentType'] == normals['componentType'] == 5126
    assert positions['count'] == normals['count']
    points = [struct.unpack_from('<fff', data, start + i*stride) for i in range(positions['count'])]
    index_accessor = doc['accessors'][primitive['indices']]
    fmt = {5123: 'H', 5125: 'I'}[index_accessor['componentType']]
    _, index_start, index_stride = layout(primitive['indices'], struct.calcsize(fmt))
    assert index_stride == struct.calcsize(fmt)
    indices = struct.unpack_from('<' + fmt*index_accessor['count'], data, index_start)
    parts = connected_parts(len(points), indices)
    for count, pose in spec['components'].items():
        candidates = [p for p in parts if len(p) == int(count)]
        if len(candidates) != 1:
            raise ValueError(f'{path.stem}: expected one component of {count} vertices')
        rotation, translation = pose['rotation'], pose['translation']
        for i in candidates[0]:
            point = points[i]
            normal = struct.unpack_from('<fff', data, normal_start + i*normal_stride)
            point = tuple(sum(rotation[a][b]*point[b] for b in range(3)) + translation[a] for a in range(3))
            normal = tuple(sum(rotation[a][b]*normal[b] for b in range(3)) for a in range(3))
            struct.pack_into('<fff', data, start + i*stride, *point)
            struct.pack_into('<fff', data, normal_start + i*normal_stride, *normal)
            points[i] = struct.unpack_from('<fff', data, start + i*stride)
    positions['min'] = [min(p[a] for p in points) for a in range(3)]
    positions['max'] = [max(p[a] for p in points) for a in range(3)]
    extras[marker] = True
    encoded = json.dumps(doc, separators=(',', ':')).encode()
    encoded += b' ' * (-len(encoded) % 4)
    result = (struct.pack('<4sII', b'glTF', 2, 28 + len(encoded) + len(data))
              + struct.pack('<I4s', len(encoded), b'JSON') + encoded
              + struct.pack('<I4s', len(data), b'BIN\0') + data)
    path.write_text(source[:match.start(1)] + base64.b64encode(result).decode() + source[match.end(1):])
    print('Repaired', path.stem)
