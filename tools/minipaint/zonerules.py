"""Zones de peinture décrites par la géométrie de la sculpture.

Un fichier zones/<clé>.json de type "rules" donne une zone par défaut puis une liste de règles
[zone, expression] appliquées dans l'ordre : la dernière règle vraie l'emporte. Les expressions sont
du numpy sur les coordonnées du STL (mm, Z vers le haut, Y vers le dos, -Y = face) :
  x, y, z, nx, ny, nz          position et normale de chaque sommet
  box(x0, x1, y0, y1, z0, z1)  boîte (None = pas de limite)
  ball(cx, cy, cz, r)          boule
  tube([[x, y, z], ...], r)    distance à une ligne brisée inférieure à r (r peut varier par point)
  relief                       hauteur au-dessus de la surface lissée (mm) : chaînes, rivets, bijoux en saillie
  relief_at(cell)              idem, surface lissée sur un rayon d'environ 1,5 × cell mm (pièces plus larges : croix, plaques)
  rumple(cell)                 dispersion des normales sur un rayon d'environ 1,5 × cell mm (0 plaque lisse … ≈ 0,5 fourrure, mailles)
  grain                        rugosité fine (≈ 0,05 peau lisse … 0,3 cordes torsadées, bois veiné)
  noise(cell, seed)            bruit lissé entre 0 et 1, grain cell en mm (ou [cx, cy, cz] : grain étiré, coulures)
  cyl(c, a)                    (hauteur, rayon, angle en degrés) autour de l'axe passant par c, de direction a
  part('nom', ...)             sommets des pièces nommées (modèle assemblé de plusieurs STL, spec 'parts')
  blob(m, nmin, nmax)          sommets de m dont la composante connexe (dans m) compte entre nmin et nmax sommets :
                               sépare une croix en relief de ses rivets, un fléau de sa chaîne…
La spec peut aussi donner 'defs' : [nom, expression] évaluées dans l'ordre avant les règles, puis
utilisables par nom (repère local d'une arme, distance à un axe…).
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
        q = P / np.asarray(c, float); i = np.floor(q).astype(np.int64); f = q - i; f = f * f * (3 - 2 * f); out = 0
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    n = (i[:, 0] + dx) * 73856093 ^ (i[:, 1] + dy) * 19349663 ^ (i[:, 2] + dz) * 83492791 ^ sd * 2654435761
                    w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                    out = out + w * (((n * 1103515245 + 12345) & 0xFFFF) / 65535.0)
        return out
    s, a, t = 0, 1, 0
    for o in range(octaves): s += a * vn(np.asarray(cell, float) / 2 ** o, seed + o); t += a; a *= 0.5
    return s / t


def relief(P, N, F=None, cell=0.5):
    """Hauteur de chaque sommet (mm, le long de sa normale) au-dessus de la surface moyennée sur un rayon
    d'environ 1,5 × cell : positive pour ce qui dépasse (chaînes, rivets, bijoux), négative dans les creux."""
    k = np.floor(P / cell).astype(np.int64); k -= k.min(0); dim = k.max(0) + 3
    key = lambda kk: ((kk[:, 0] + 1) * dim[1] + (kk[:, 1] + 1)) * dim[2] + (kk[:, 2] + 1)
    uk, inv = np.unique(key(k), return_inverse=True)
    cnt = np.bincount(inv).astype(float); sx = np.stack([np.bincount(inv, P[:, a]) for a in range(3)], 1)
    S = np.zeros_like(P); C = np.zeros(len(P))
    for d in np.array(np.meshgrid([-1, 0, 1], [-1, 0, 1], [-1, 0, 1])).reshape(3, -1).T:
        q = key(k + d); pos = np.searchsorted(uk, q); pos = np.minimum(pos, len(uk) - 1); ok = uk[pos] == q
        S[ok] += sx[pos[ok]]; C[ok] += cnt[pos[ok]]
    return ((P - S / C[:, None]) * N).sum(1)


def rumple(P, N, cell=1.0):
    """1 - longueur de la normale moyenne des sommets voisins (même voisinage que relief) : nulle sur une
    plaque ou une peau lisse, élevée sur la fourrure, les mailles, les cheveux (normales en tous sens)."""
    k = np.floor(P / cell).astype(np.int64); k -= k.min(0); dim = k.max(0) + 3
    key = lambda kk: ((kk[:, 0] + 1) * dim[1] + (kk[:, 1] + 1)) * dim[2] + (kk[:, 2] + 1)
    uk, inv = np.unique(key(k), return_inverse=True)
    cnt = np.bincount(inv).astype(float); sn = np.stack([np.bincount(inv, N[:, a]) for a in range(3)], 1)
    S = np.zeros_like(P); C = np.zeros(len(P))
    for d in np.array(np.meshgrid([-1, 0, 1], [-1, 0, 1], [-1, 0, 1])).reshape(3, -1).T:
        q = key(k + d); pos = np.searchsorted(uk, q); pos = np.minimum(pos, len(uk) - 1); ok = uk[pos] == q
        S[ok] += sn[pos[ok]]; C[ok] += cnt[pos[ok]]
    return 1 - np.linalg.norm(S, axis=1) / C


def grain(P, N, F, smooth=6):
    """Rugosité fine de la surface : courbure locale en valeur absolue, moyennée sur quelques arêtes.
    Élevée sur les cordes torsadées, le bois veiné, les arêtes vives ; faible sur la peau et les tissus lisses."""
    import compose
    c = np.abs(compose.curvature(P, N, F, smooth=0, pct=99.5))
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); E = np.unique(np.sort(E, 1), axis=0)
    cnt = np.maximum(np.bincount(E.ravel(), minlength=len(P)), 1)
    for _ in range(smooth):
        s = np.zeros(len(P)); np.add.at(s, E[:, 0], c[E[:, 1]]); np.add.at(s, E[:, 1], c[E[:, 0]]); c = 0.5 * c + 0.5 * s / cnt
    return c


def _blob(F, m, nmin=0, nmax=np.inf):
    m = np.asarray(m, bool); E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); E = E[m[E[:, 0]] & m[E[:, 1]]]
    lab = np.arange(len(m))
    while True:
        new = lab.copy(); mn = np.minimum(lab[E[:, 0]], lab[E[:, 1]])
        np.minimum.at(new, E[:, 0], mn); np.minimum.at(new, E[:, 1], mn); new = new[new][new]
        if (new == lab).all(): break
        lab = new
    cnt = np.bincount(lab[m], minlength=len(m))[lab]
    return m & (cnt >= nmin) & (cnt <= nmax)


def _cyl(P, c, a):
    """Coordonnées cylindriques autour de l'axe (c, a) : hauteur le long de a, rayon, angle en degrés
    (0 = vers le haut du monde projeté sur le plan, sens direct autour de a)."""
    a = np.asarray(a, float); a = a / np.linalg.norm(a); d = P - np.asarray(c, float); h = d @ a; dp = d - np.outer(h, a)
    up = np.array([0, 0, 1.0]) - a * a[2]; up /= np.linalg.norm(up); e1 = np.cross(a, up)
    return h, np.linalg.norm(dp, axis=1), np.degrees(np.arctan2(dp @ e1, dp @ up))


def zones(spec, P, N, F=None, part=None):
    """Indice de zone (dans spec['names']) de chaque sommet. part : indice de pièce de chaque sommet
    (modèle en plusieurs pièces), pour les règles part('nom')."""
    names = spec['names']; out = np.full(len(P), names.index(spec['default']))
    x, y, z = P.T; nx, ny, nz = N.T
    rel = relief(P, N) if any('relief' in e for _, e in spec['rules'] + spec.get('defs', [])) else None
    grn = grain(P, N, F) if F is not None and any('grain' in e for _, e in spec['rules'] + spec.get('defs', [])) else None
    lim = lambda v, a, b: (v >= (-np.inf if a is None else a)) & (v <= (np.inf if b is None else b))
    env = dict(np=np, x=x, y=y, z=z, nx=nx, ny=ny, nz=nz, grain=grn,
               box=lambda x0, x1, y0, y1, z0, z1: lim(x, x0, x1) & lim(y, y0, y1) & lim(z, z0, z1),
               ball=lambda cx, cy, cz, r: (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 < r * r,
               tube=lambda pts, r: _tube(P, pts, r), noise=lambda cell, seed=0: noise(P, cell, seed), relief=rel,
               cyl=lambda c, a: _cyl(P, c, a), blob=lambda m, nmin=0, nmax=np.inf: _blob(F, m, nmin, nmax), relief_at=lambda c: relief(P, N, cell=c), rumple=lambda c=1.0: rumple(P, N, c),
               part=lambda *ns: np.isin(part, [[p['name'] for p in spec['parts']].index(n) for n in ns]))
    for name, expr in spec.get('defs', []):
        env[name] = eval(expr, {'__builtins__': {}}, env)
    for name, expr in spec['rules']:
        m = eval(expr, {'__builtins__': {}}, env)
        out[np.broadcast_to(m, out.shape)] = names.index(name)
    return out


def load(spec, root):
    """Importe la sculpture : un STL ('source'), ou plusieurs pièces assemblées ('parts' : liste de
    {name, file, R, t}, R matrice 3×3 et t translation en mm, puis 'shift' retranché à l'ensemble).
    Chaque sommet garde l'indice de sa pièce dans l'attribut 'part'. À appeler dans Blender."""
    import os, bpy, numpy as np
    if 'parts' not in spec:
        src = os.path.join(root, spec['source'])
        if src.lower().endswith('.obj'):   # OBJ : coordonnées brutes du fichier, sans conversion d'axes (comme un STL)
            bpy.ops.wm.obj_import(filepath=src, forward_axis='Y', up_axis='Z')
        else: bpy.ops.wm.stl_import(filepath=src)
        return bpy.context.selected_objects[0]
    objs = []
    for i, p in enumerate(spec['parts']):
        bpy.ops.wm.stl_import(filepath=os.path.join(root, p['file'])); o = bpy.context.selected_objects[0]
        me = o.data; P = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', P)
        P = P.reshape(-1, 3) @ np.array(p['R']).T + np.array(p['t']) - np.array(spec.get('shift', (0, 0, 0)))
        me.vertices.foreach_set('co', P.ravel()); me.update()
        me.attributes.new('part', 'INT', 'POINT').data.foreach_set('value', np.full(len(me.vertices), i))
        objs.append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join()
    return objs[0]


def part_of(me):
    """Indice de pièce de chaque sommet (None pour un STL d'un seul tenant)."""
    import numpy as np
    if 'part' not in me.attributes: return None
    a = np.zeros(len(me.vertices), np.int64); me.attributes['part'].data.foreach_get('value', a); return a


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
