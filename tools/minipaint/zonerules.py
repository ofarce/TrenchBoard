"""Zones de peinture décrites par la géométrie (sculptures d'un seul tenant, sans pièces séparées).

Un fichier zones/<clé>.json de type "rules" donne une zone par défaut puis une liste de règles
[zone, expression] appliquées dans l'ordre : la dernière règle vraie l'emporte. Les expressions sont
du numpy sur les coordonnées du STL (mm, Z vers le haut, Y vers le dos, -Y = face) :
  x, y, z, nx, ny, nz          position et normale de chaque sommet
  box(x0, x1, y0, y1, z0, z1)  boîte (None = pas de limite)
  ball(cx, cy, cz, r)          boule
  tube([[x, y, z], ...], r)    distance à une ligne brisée inférieure à r (r peut varier par point)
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


def zones(spec, P, N):
    """Indice de zone (dans spec['names']) de chaque sommet."""
    names = spec['names']; out = np.full(len(P), names.index(spec['default']))
    x, y, z = P.T; nx, ny, nz = N.T
    lim = lambda v, a, b: (v >= (-np.inf if a is None else a)) & (v <= (np.inf if b is None else b))
    env = dict(np=np, x=x, y=y, z=z, nx=nx, ny=ny, nz=nz,
               box=lambda x0, x1, y0, y1, z0, z1: lim(x, x0, x1) & lim(y, y0, y1) & lim(z, z0, z1),
               ball=lambda cx, cy, cz, r: (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 < r * r,
               tube=lambda pts, r: _tube(P, pts, r))
    for name, expr in spec['rules']:
        m = eval(expr, {'__builtins__': {}}, env)
        out[np.broadcast_to(m, out.shape)] = names.index(name)
    return out
