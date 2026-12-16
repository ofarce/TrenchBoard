"""Figurine détaillée et peinte, à partir du STL d'origine (sculpture haute définition).

Usage : blender -b -P tools/minipaint/bake_stl.py -- <clé> [--size 2048] [--faces 40000]
(clé = nom du fichier de zones ; le modèle produit s'appelle comme la clé, ou comme 'out' dans ce fichier)

Entrées : tools/minipaint/zones/<clé>.json (STL ou pièces à assembler, et règles de zones, voir zonerules.py),
tools/minipaint/recipes.json. Sortie : models3d/<clé ou out>.js (GLB : maillage allégé, couleur, ORM et
carte de normales en WebP), et les images intermédiaires dans RawModels/minipaint/<clé>/.

Le STL est allégé pour le jeu ; tout ce qui se voit à l'échelle de la figurine (relief fin, zones,
courbure, ombres, rouille) est calculé sur la sculpture complète puis cuit sur le modèle allégé.
"""
import base64, json, math, os, sys, time

import bmesh
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import compose, zonerules

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
argv = sys.argv[sys.argv.index('--') + 1:]
KEY = argv[0]
opt = lambda k, d: type(d)(argv[argv.index(k) + 1]) if k in argv else d
SIZE, FACES = opt('--size', 2048), opt('--faces', 40000)
SS = 2                                   # cuisson en double résolution, réduite ensuite (anticrénelage)
BAKE = SIZE * SS
TMP = os.path.join(ROOT, 'RawModels', 'minipaint', KEY); os.makedirs(TMP, exist_ok=True)
T0 = time.time()
def say(m): print(f'[minipaint {time.time() - T0:5.0f}s] {m}', flush=True)

SPEC = json.load(open(os.path.join(HERE, 'zones', KEY + '.json')))
OUT = SPEC.get('out', KEY)            # clé du modèle produit (models3d/<OUT>.js)
RECIPES = json.load(open(os.path.join(HERE, 'recipes.json')))
recipes = [RECIPES[n] for n in SPEC['names']]
hexrgb = lambda h: [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]


def arrays(me):
    P = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', P)
    N = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('normal', N)
    F = np.zeros(len(me.polygons) * 3, np.int64); me.polygons.foreach_get('vertices', F)
    return P.reshape(-1, 3), N.reshape(-1, 3), F.reshape(-1, 3)


def face_zones(zv, F):
    tz = zv[F]; return np.where(tz[:, 1] == tz[:, 2], tz[:, 1], tz[:, 0])


def vnoise(P, cell, seed):
    """Bruit de valeurs lissé (interpolation trilinéaire d'un réseau aléatoire)."""
    q = P / cell; i = np.floor(q).astype(np.int64); f = q - i; f = f * f * (3 - 2 * f)
    def h(dx, dy, dz):
        n = (i[:, 0] + dx) * 73856093 ^ (i[:, 1] + dy) * 19349663 ^ (i[:, 2] + dz) * 83492791 ^ seed * 2654435761
        return ((n * 1103515245 + 12345) & 0xFFFF) / 65535.0
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                out = out + w * h(dx, dy, dz)
    return out


def fbm(P, cell, seed, octaves=4):
    s, a, t = 0, 1, 0
    for o in range(octaves): s += a * vnoise(P, cell / 2 ** o, seed + o); t += a; a *= 0.5
    return s / t


# ---------- Sculpture complète ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
hi = zonerules.load(SPEC, ROOT); hi.name = KEY + '_hi'
zonerules.orient(hi, SPEC)
bm = bmesh.new(); bm.from_mesh(hi.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(hi.data); bm.free()
hme = hi.data; hme.shade_smooth()
P, N, F = arrays(hme); say(f'STL : {len(F)} triangles, {len(P)} sommets')
zv = zonerules.zones(SPEC, P, N, F, zonerules.part_of(hme))
curv = compose.curvature(P, N, F, smooth=3)
span = np.ptp(P, 0).max(); zr = (P[:, 2] - P[:, 2].min()) / np.ptp(P[:, 2])
grime = np.clip(0.25 + 0.6 * fbm(P, span / 8, 1) + 0.35 * (1 - zr) ** 2, 0, 1)
rustn, fine = fbm(P, 2.5, 7), fbm(P, 0.6, 13)
for name, cols in (('aux', (curv * 0.5 + 0.5, N[:, 2] * 0.5 + 0.5, grime)), ('aux2', (rustn, fine, 0 * fine))):
    a = hme.color_attributes.new(name, 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.stack([*cols, np.ones(len(P))], 1).ravel().astype(np.float32))
mats = []
for k, r in enumerate(recipes):
    m = bpy.data.materials.new(f'z{k}'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); rgb = nt.nodes.new('ShaderNodeRGB')
    a1 = nt.nodes.new('ShaderNodeVertexColor'); a1.layer_name = 'aux'; a2 = nt.nodes.new('ShaderNodeVertexColor'); a2.layer_name = 'aux2'
    nt.links.new(em.outputs[0], out.inputs['Surface']); m['rgb'], m['em'], m['a1'], m['a2'] = rgb.name, em.name, a1.name, a2.name
    hme.materials.append(m); mats.append(m)
hme.polygons.foreach_set('material_index', face_zones(zv, F).astype(np.int32))
say('zones : ' + ', '.join(f'{n} {c}' for n, c in zip(SPEC['names'], np.bincount(zv, minlength=len(SPEC['names'])))))

# ---------- Modèle allégé pour le jeu ----------
lme = hme.copy(); lme.materials.clear(); [lme.color_attributes.remove(a) for a in list(lme.color_attributes)]
lo = bpy.data.objects.new(KEY, lme); bpy.context.scene.collection.objects.link(lo)
dec = lo.modifiers.new('d', 'DECIMATE'); dec.ratio = FACES / len(F); dec.use_collapse_triangulate = True
bpy.context.view_layer.objects.active = lo; bpy.ops.object.modifier_apply(modifier='d')
lP, lN, lF = arrays(lme); lzone = face_zones(zonerules.zones(SPEC, lP, lN, lF, zonerules.part_of(lme)), lF)
say(f'allégé : {len(lF)} triangles')
bm = bmesh.new(); bm.from_mesh(lme); bm.faces.ensure_lookup_table(); cell = span / SPEC.get('seam_grid', 6)
sharp = math.radians(SPEC.get('seam_angle', 60))   # modèle allégé très froissé (chaînes) : relever l'angle, ou 180 pour aucune
if not SPEC.get('seam_zones', True): lzone = np.zeros_like(lzone)   # zones morcelées (coulures, éclaboussures) : pas de couture à leurs limites
for e in bm.edges:                       # coutures : limites de zones, arêtes vives, grille 3D (pas de grandes pièces étirées)
    f = e.link_faces; a, b = (np.floor(np.array(v.co) / cell) for v in e.verts)
    e.seam = bool(len(f) != 2 or lzone[f[0].index] != lzone[f[1].index] or e.calc_face_angle(0) > sharp or (a != b).any())
bm.to_mesh(lme); bm.free(); lme.shade_smooth()
for o in bpy.context.scene.objects: o.select_set(o == lo)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0.0015)
bpy.ops.uv.average_islands_scale()      # même densité de pixels partout (sinon les grandes pièces froissées écrasent les autres)
bpy.ops.uv.pack_islands(margin=0.0015, rotate=True)
bpy.ops.object.mode_set(mode='OBJECT'); say('dépliage fait')
tgt = bpy.data.materials.new('target'); tgt.use_nodes = True; tnode = tgt.node_tree.nodes.new('ShaderNodeTexImage')
tgt.node_tree.nodes.active = tnode; lme.materials.append(tgt)

# ---------- Cuissons sculpture → modèle allégé ----------
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = span * 0.1
bk = sc.render.bake; bk.margin = 6 * SS; bk.margin_type = 'EXTEND'; bk.use_selected_to_active = True
bk.cage_extrusion = 0.12; bk.max_ray_distance = 0.6
for o in sc.objects: o.select_set(True)
bpy.context.view_layer.objects.active = lo


def bake(kind, values=None, layer=None, samples=1):
    img = bpy.data.images.new(kind, BAKE, BAKE, alpha=False, float_buffer=True); img.colorspace_settings.name = 'Non-Color'
    tnode.image = img
    for k, m in enumerate(mats):
        nt = m.node_tree; em = nt.nodes[m['em']]
        for l in list(em.inputs['Color'].links): nt.links.remove(l)
        if layer: nt.links.new(nt.nodes[m[layer]].outputs['Color'], em.inputs['Color'])
        elif values: nt.nodes[m['rgb']].outputs[0].default_value = (*values(recipes[k]), 1); nt.links.new(nt.nodes[m['rgb']].outputs[0], em.inputs['Color'])
    sc.cycles.samples = samples
    bpy.ops.object.bake(type={'ao': 'AO', 'normal': 'NORMAL'}.get(kind, 'EMIT'), normal_space='TANGENT')
    a = np.array(img.pixels[:], dtype=np.float32).reshape(BAKE, BAKE, 4)[..., :3]; bpy.data.images.remove(img)
    say(f'{kind} cuit'); return a


maps = dict(base=bake('base', lambda r: hexrgb(r['base'])),
            par1=bake('par1', lambda r: (r['metal'], r['rough'], r['wash'])),
            par2=bake('par2', lambda r: (r['hl'], r['grime'], r.get('rust', 0))),
            aux=bake('aux', layer='a1'), aux2=bake('aux2', layer='a2'),
            ao=bake('ao', samples=24)[..., 0], normal=bake('normal'))
albedo, orm = compose.compose(maps['base'], maps['par1'], maps['par2'], maps['aux'], maps['ao'], maps['aux2'])
down = lambda a: a.reshape(SIZE, SS, SIZE, SS, -1).mean((1, 3))
nrm = down(maps['normal'] * 2 - 1); nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True) + 1e-9
albedo, orm, nrm = down(albedo), down(orm), nrm * 0.5 + 0.5


def save(a, name, srgb):
    i = bpy.data.images.new(name, SIZE, SIZE, alpha=False); i.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
    i.pixels.foreach_set(np.concatenate([a, np.ones((SIZE, SIZE, 1))], -1).astype(np.float32).ravel())
    i.filepath_raw = os.path.join(TMP, name + '.png'); i.file_format = 'PNG'; i.save(); return i


im_alb, im_orm, im_nrm = save(albedo, 'albedo', True), save(orm, 'orm', False), save(nrm, 'normal', False)

# ---------- Matériau final et export ----------
bpy.data.objects.remove(hi)
fin = bpy.data.materials.new(KEY + '_paint'); fin.use_nodes = True; nt = fin.node_tree; bsdf = nt.nodes['Principled BSDF']
ta, to, tn = (nt.nodes.new('ShaderNodeTexImage') for _ in range(3)); ta.image, to.image, tn.image = im_alb, im_orm, im_nrm
sep = nt.nodes.new('ShaderNodeSeparateColor'); nm = nt.nodes.new('ShaderNodeNormalMap')
nt.links.new(ta.outputs['Color'], bsdf.inputs['Base Color']); nt.links.new(to.outputs['Color'], sep.inputs['Color'])
nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness']); nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])
nt.links.new(tn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
lme.materials.clear(); lme.materials.append(fin)
if 'feet' in SPEC:                      # glTF (Y vers le haut) : x, -y du STL → le jeu pose la figurine sur ses pieds
    lo['baseCenter'] = [SPEC['feet'][0], -SPEC['feet'][1]]
for o in sc.objects: o.select_set(o == lo)
out = os.path.join(TMP, KEY + '.glb')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_yup=True, export_apply=False,
                          export_texcoords=True, export_normals=True, export_tangents=True, export_materials='EXPORT',
                          export_image_format='WEBP', export_image_quality=86, export_animations=False, export_extras=True)
data = open(out, 'rb').read(); dst = os.path.join(ROOT, 'models3d', OUT + '.js')
open(dst, 'w').write(f'// Généré par tools/minipaint/bake_stl.py à partir du STL d\'origine (peinture cuite en textures)\n'
                     f'window.MODEL_DATA = window.MODEL_DATA || {{}};\nwindow.MODEL_DATA["{OUT}"] = ["{base64.b64encode(data).decode()}"];\n')
say(f'{dst} : {len(data) / 1e6:.2f} Mo, {len(lF)} triangles, {SIZE}px')
