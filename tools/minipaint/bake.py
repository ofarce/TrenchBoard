"""Peinture « figurine » d'une sculpture embarquée, cuite en textures dans Blender.

Usage (Blender 4.2+ en arrière-plan) :
  blender -b -P tools/minipaint/bake.py -- <clé> [--size 1024] [--high chemin.stl|obj|glb]

Entrées : models3d/<clé>.js (GLB embarqué), tools/minipaint/zones/<clé>.json (zone de chaque
sommet), tools/minipaint/recipes.json (recette de peinture par zone).
Sortie : models3d/<clé>_hd.js, un GLB avec coordonnées de texture, couleur et ORM en WebP.

Étapes : dépliage UV automatique ; cuisson de l'occlusion ambiante, de la courbure, de
l'orientation et des paramètres de zone ; composition à la manière d'un peintre de figurines :
couleur de fond, lavis dans les creux, éclairage zénithal, brossage à sec des arêtes,
salissure. Avec --high, une sculpture détaillée sert de source : son relief est cuit en carte
de normales sur le maillage du jeu (non utilisé par le pilote, faute de STL d'origine).
"""
import base64, json, math, os, re, struct, sys

import bpy
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
KEY = argv[0]
SIZE = int(argv[argv.index('--size') + 1]) if '--size' in argv else 1024
HIGH = argv[argv.index('--high') + 1] if '--high' in argv else None
SEAM_ANGLE = float(argv[argv.index('--seam') + 1]) if '--seam' in argv else 60
GRID = float(argv[argv.index('--grid') + 1]) if '--grid' in argv else 6
UNWRAP = argv[argv.index('--unwrap') + 1] if '--unwrap' in argv else 'ANGLE_BASED'
BAKE = SIZE * 2                     # cuisson en double résolution, réduite ensuite (anticrénelage)
TMP = os.path.join(ROOT, 'RawModels', 'minipaint', KEY); os.makedirs(TMP, exist_ok=True)

# ---------- Lecture du GLB embarqué (ordre des sommets conservé) ----------
js = open(os.path.join(ROOT, 'models3d', KEY + '.js')).read()
glb = base64.b64decode(re.findall(r'"([A-Za-z0-9+/=]{100,})"', js)[0])
jl = struct.unpack('<I', glb[12:16])[0]; J = json.loads(glb[20:20 + jl]); BIN = glb[28 + jl:]
def accessor(i):
    a = J['accessors'][i]; bv = J['bufferViews'][a['bufferView']]
    dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[a['componentType']]
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    assert bv.get('byteStride') in (None, n * np.dtype(dt).itemsize), 'tampon entrelacé non géré'
    return np.frombuffer(BIN, dt, a['count'] * n, bv.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], n)
prims = [p for m in J['meshes'] for p in m['primitives']]
assert len(prims) == 1 and not any(k in n for n in J['nodes'] for k in ('matrix', 'translation', 'rotation', 'scale')), 'pilote : une seule primitive, sans transformation'
P = accessor(prims[0]['attributes']['POSITION']).astype(np.float64)
N = accessor(prims[0]['attributes']['NORMAL']).astype(np.float64)
F = accessor(prims[0]['indices']).reshape(-1, 3).astype(np.int64)

# ---------- Zones et recettes ----------
Z = json.load(open(os.path.join(ROOT, 'tools', 'minipaint', 'zones', KEY + '.json')))
zone = np.array([ord(ch) - 65 for n, ch in re.findall(r'(\d*)([A-Z])', Z['rle']) for _ in range(int(n or 1))])
assert len(zone) == len(P), f'zones : {len(zone)} pour {len(P)} sommets'
RECIPES = json.load(open(os.path.join(ROOT, 'tools', 'minipaint', 'recipes.json')))
recipes = [RECIPES[h] for h in Z['pal']]
hexrgb = lambda h: [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
tz = zone[F]                                           # zone d'une face : majorité de ses trois sommets
face_zone = np.where(tz[:, 1] == tz[:, 2], tz[:, 1], tz[:, 0])

# ---------- Mesures par sommet : courbure, orientation, bruit de salissure ----------
E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); E = np.unique(np.sort(E, 1), axis=0)
def curvature():
    acc = np.zeros(len(P)); cnt = np.zeros(len(P))
    for a, b in ((E[:, 0], E[:, 1]), (E[:, 1], E[:, 0])):
        d = P[b] - P[a]; L = np.linalg.norm(d, axis=1) + 1e-9
        np.add.at(acc, a, -(N[a] * d).sum(1) / L); np.add.at(cnt, a, 1)
    c = acc / np.maximum(cnt, 1)
    for _ in range(2):                                 # lissage : évite le crénelage des arêtes
        s = np.zeros(len(P)); np.add.at(s, E[:, 0], c[E[:, 1]]); np.add.at(s, E[:, 1], c[E[:, 0]])
        c = 0.5 * c + 0.5 * s / np.maximum(cnt, 1)
    return np.clip(c / (np.percentile(np.abs(c), 97) + 1e-9), -1, 1)
curv = curvature()
up = np.clip(N[:, 1], -1, 1)                           # glTF : Y vers le haut
def noise3(p, f):
    g = np.sin(p[:, 0] * f * 1.7 + 1.3) * np.sin(p[:, 1] * f * 1.1 + 2.1) * np.sin(p[:, 2] * f * 1.3 + 0.7)
    return g + 0.5 * np.sin(p[:, 0] * f * 3.9 + p[:, 2] * f * 2.3) * np.sin(p[:, 1] * f * 4.1 + 1.9)
span = np.ptp(P, 0).max()
grime = np.clip(0.5 + 0.35 * noise3(P, 6 / span) + 0.25 * (1 - (P[:, 1] - P[:, 1].min()) / np.ptp(P[:, 1])), 0, 1)   # plus sale vers le bas

# ---------- Scène Blender ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
me = bpy.data.meshes.new(KEY); me.from_pydata(P.tolist(), [], F.tolist())
assert len(me.vertices) == len(P) and len(me.polygons) == len(F)
me.shade_smooth(); me.normals_split_custom_set_from_vertices(N.tolist())
ob = bpy.data.objects.new(KEY, me); bpy.context.scene.collection.objects.link(ob)
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
aux = me.color_attributes.new('aux', 'FLOAT_COLOR', 'POINT')
aux.data.foreach_set('color', np.stack([curv * 0.5 + 0.5, up * 0.5 + 0.5, grime, np.ones(len(P))], 1).ravel().astype(np.float32))

# Dépliage par grandes pièces : coutures aux limites de zones (invisibles, la couleur y change déjà) et aux arêtes vives.
# Le dépliage automatique par angle éclatait le maillage décimé en milliers d'îlots minuscules.
import bmesh
# Une grille 3D découpe aussi les grandes pièces (cape, tabard) : sinon elles s'aplatissent en disques très étirés.
bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
cell = span / GRID
for e in bm.edges:
    f = e.link_faces; a, b = (np.floor(np.array(v.co) / cell) for v in e.verts)
    e.seam = bool(len(f) != 2 or face_zone[f[0].index] != face_zone[f[1].index] or e.calc_face_angle(0) > math.radians(SEAM_ANGLE) or (a != b).any())
bm.to_mesh(me); bm.free()
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.unwrap(method=UNWRAP, margin=0.002)
bpy.ops.uv.pack_islands(margin=0.002, rotate=True)
bpy.ops.object.mode_set(mode='OBJECT')
uvs = np.zeros(len(me.loops) * 2); me.uv_layers.active.data.foreach_get('uv', uvs)
print(f'[minipaint] dépliage : {len({(round(u, 6), round(v, 6), l.vertex_index) for (u, v), l in zip(uvs.reshape(-1, 2), me.loops)})} sommets UV', flush=True)

sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
sc.render.bake.margin = 8; sc.render.bake.margin_type = 'EXTEND'
sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = span * 0.12

def img(name):
    i = bpy.data.images.new(name, BAKE, BAKE, alpha=False, float_buffer=True); i.colorspace_settings.name = 'Non-Color'; return i
# un matériau par zone : émission = valeur à cuire, nœud image actif = cible
mats = []
for k, r in enumerate(recipes):
    m = bpy.data.materials.new(f'z{k}'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); rgb = nt.nodes.new('ShaderNodeRGB'); at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'aux'
    tex = nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active = tex; tex.select = True
    nt.links.new(em.outputs[0], out.inputs['Surface']); m['rgb'] = rgb.name; m['em'] = em.name; m['at'] = at.name; m['tex'] = tex.name
    me.materials.append(m); mats.append(m)
me.polygons.foreach_set('material_index', face_zone.astype(np.int32))

def bake(kind, values=None, use_aux=False, samples=1):
    target = img(kind)
    for k, m in enumerate(mats):
        nt = m.node_tree; em = nt.nodes[m['em']]
        for l in list(em.inputs['Color'].links): nt.links.remove(l)
        if use_aux: nt.links.new(nt.nodes[m['at']].outputs['Color'], em.inputs['Color'])
        elif values is not None: nt.nodes[m['rgb']].outputs[0].default_value = (*values(recipes[k]), 1); nt.links.new(nt.nodes[m['rgb']].outputs[0], em.inputs['Color'])
        nt.nodes[m['tex']].image = target
    sc.cycles.samples = samples
    bpy.ops.object.bake(type='AO' if kind == 'ao' else 'EMIT')
    a = np.array(target.pixels[:], dtype=np.float32).reshape(BAKE, BAKE, 4)[..., :3]
    print(f'[minipaint] {kind} cuit', flush=True); return a

base = bake('base', lambda r: hexrgb(r['base']), samples=4)
par1 = bake('par1', lambda r: (r['metal'], r['rough'], r['wash']), samples=4)
par2 = bake('par2', lambda r: (r['hl'], r['grime'], 0), samples=4)
auxm = bake('aux', use_aux=True, samples=4)
ao = bake('ao', samples=64)[..., 0]
normal_map = None
if HIGH: raise SystemExit('--high : à brancher quand une sculpture détaillée sera disponible')

# ---------- Composition « peintre de figurines » (valeurs sRGB) ----------
sm = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
c = auxm[..., 0] * 2 - 1; upv = auxm[..., 1] * 2 - 1; dirt = auxm[..., 2]
metal, rough, wash = par1[..., 0], par1[..., 1], par1[..., 2]; hl, grime_k = par2[..., 0], par2[..., 1]
cav, edge = np.clip(-c, 0, 1), np.clip(c, 0, 1)
col = base.copy()
shade = (0.38 + 0.62 * np.clip(ao, 0, 1) ** 1.25) * (1 - 0.5 * sm(0.05, 0.6, cav))      # lavis : creux et occlusions
col *= (1 - wash + wash * shade)[..., None]
col *= (0.84 + 0.22 * sm(-0.6, 0.9, upv))[..., None]                                    # éclairage zénithal
lift = np.minimum(1, base * 1.6 + 0.07)                                                  # brossage à sec des arêtes
k = (sm(0.1, 0.55, edge) * hl)[..., None]; col = col + (lift - col) * k
g = (grime_k * sm(0.45, 0.95, dirt))[..., None]                                          # salissure brun-ocre, surtout en bas
col = col * (1 - 0.28 * g) + np.array([0.33, 0.25, 0.16]) * 0.28 * g
rough_f = np.clip(rough + 0.12 * cav - 0.08 * edge * metal, 0.05, 1)
def down(a): return a.reshape(SIZE, 2, SIZE, 2, -1).mean((1, 3))
albedo = down(np.clip(col, 0, 1)); orm = down(np.stack([np.ones_like(metal), rough_f, metal], -1))

def save(a, name, srgb):
    i = bpy.data.images.new(name, SIZE, SIZE, alpha=False); i.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
    i.pixels.foreach_set(np.concatenate([a, np.ones((SIZE, SIZE, 1))], -1).astype(np.float32).ravel())
    i.filepath_raw = os.path.join(TMP, name + '.png'); i.file_format = 'PNG'; i.save(); return i
im_alb = save(albedo, 'albedo', True); im_orm = save(orm, 'orm', False)

# ---------- Matériau final et export ----------
fin = bpy.data.materials.new(KEY + '_paint'); fin.use_nodes = True; nt = fin.node_tree
bsdf = nt.nodes['Principled BSDF']; ta = nt.nodes.new('ShaderNodeTexImage'); ta.image = im_alb
to = nt.nodes.new('ShaderNodeTexImage'); to.image = im_orm; sep = nt.nodes.new('ShaderNodeSeparateColor')
nt.links.new(ta.outputs['Color'], bsdf.inputs['Base Color']); nt.links.new(to.outputs['Color'], sep.inputs['Color'])
nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness']); nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])
me.materials.clear(); me.materials.append(fin); me.color_attributes.remove(me.color_attributes['aux'])
out = os.path.join(TMP, KEY + '_hd.glb')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_yup=False, export_apply=False,
                          export_texcoords=True, export_normals=True, export_materials='EXPORT', export_image_format='WEBP',
                          export_image_quality=88, export_animations=False)
data = open(out, 'rb').read()
dst = os.path.join(ROOT, 'models3d', KEY + '_hd.js')
open(dst, 'w').write(f'// Généré par tools/minipaint/bake.py à partir de models3d/{KEY}.js (peinture cuite en textures)\n'
                     f'window.MODEL_DATA = window.MODEL_DATA || {{}};\nwindow.MODEL_DATA["{KEY}_hd"] = ["{base64.b64encode(data).decode()}"];\n')
print(f'[minipaint] {dst} : {len(data) / 1e6:.2f} Mo, {len(P)} sommets, {SIZE}px', flush=True)
