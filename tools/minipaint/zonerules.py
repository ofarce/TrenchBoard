"""Zones de peinture décrites par la géométrie (sculptures d'un seul tenant, sans pièces séparées).

Un fichier zones/<clé>.json de type "rules" donne une zone par défaut puis une liste de règles
[zone, expression] appliquées dans l'ordre : la dernière règle vraie l'emporte. Les expressions sont
du numpy sur les coordonnées du STL (mm, Z vers le haut, Y vers le dos, -Y = face) :
  x, y, z, nx, ny, nz          position et normale de chaque sommet
  box(x0, x1, y0, y1, z0, z1)  boîte (None = pas de limite)
  ball(cx, cy, cz, r)          boule
  tube([[x, y, z], ...], r)    distance à une ligne brisée inférieure à r (r peut varier par point)
  noise(cell, seed)            bruit lissé entre 0 et 1, de taille de grain cell (mm) : éclaboussures, coulures
Les fichiers sont écrits à la main pour ce projet : ils sont évalués tels quels.
"""
import numpy as np


def _tube(P, pts, r):
    pts = np.asarray(pts, float); rr = np.broadcast_to(np.asarray(r, float), (len(pts),))
    best = np.full(len(P), np.inf)
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]; d = b - a
        t = np.clip(((P - a) @ d) / (d @ d), 0, 1)
        dist = np.linalg.norm(P - (a + t[:, None] * d), axis=1) / (rr[i] + (rr[i + 1] - rr[i]) * t)
        best = np.minimum(best, dist)
    return best < 1


def noise(P, cell, seed=0, octaves=3):
    """Bruit de valeurs lissé (fbm), entre 0 et 1."""
    def vn(c, sd):
        q = P / c; i = np.floor(q).astype(np.int64); f = q - i; f = f * f * (3 - 2 * f); out = 0
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    n = (i[:, 0] + dx) * 73856093 ^ (i[:, 1] + dy) * 19349663 ^ (i[:, 2] + dz) * 83492791 ^ sd * 2654435761
                    w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                    out = out + w * (((n * 1103515245 + 12345) & 0xFFFF) / 65535.0)
        return out
    s, a, t = 0, 1, 0
    for o in range(octaves): s += a * vn(cell / 2 ** o, seed + o); t += a; a *= 0.5
    return s / t


def zones(spec, P, N):
    """Indice de zone (dans spec['names']) de chaque sommet."""
    names = spec['names']; out = np.full(len(P), names.index(spec['default']))
    x, y, z = P.T; nx, ny, nz = N.T
    lim = lambda v, a, b: (v >= (-np.inf if a is None else a)) & (v <= (np.inf if b is None else b))
    env = dict(np=np, x=x, y=y, z=z, nx=nx, ny=ny, nz=nz,
               box=lambda x0, x1, y0, y1, z0, z1: lim(x, x0, x1) & lim(y, y0, y1) & lim(z, z0, z1),
               ball=lambda cx, cy, cz, r: (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 < r * r,
               tube=lambda pts, r: _tube(P, pts, r), noise=lambda cell, seed=0: noise(P, cell, seed))
    for name, expr in spec['rules']:
        m = eval(expr, {'__builtins__': {}}, env)
        out[np.broadcast_to(m, out.shape)] = names.index(name)
    return out


def orient(obj, spec):
    """Redresse le STL (spec 'rotate' : angles en degrés autour de X, Y, Z) et pose ses pieds à z = 0
    (spec 'ground'). Les règles de zones s'écrivent dans ce repère redressé. À appeler dans Blender."""
    import math, bpy, numpy as np
    if 'rotate' not in spec and not spec.get('ground'): return
    obj.rotation_euler = [math.radians(a) for a in spec.get('rotate', (0, 0, 0))]
    bpy.context.view_layer.objects.active = obj; obj.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    if spec.get('ground'):
        P = np.zeros(len(obj.data.vertices) * 3); obj.data.vertices.foreach_get('co', P)
        zmin = P.reshape(-1, 3)[:, 2].min()
        for v in obj.data.vertices: v.co.z -= zmin
