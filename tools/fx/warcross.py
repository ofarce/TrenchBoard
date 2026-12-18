"""Grenade War-Cross : la croix lancée (modèle animé) et son explosion sacrée (planche de sprites), faites dans Blender.

Usage : blender -b -P tools/fx/warcross.py -- [--size 192] [--samples 16] [--frames 16] [--gpu] [--reuse]   (≈ 7 min sur 8 cœurs ; --reuse : planche seule)

Sortie : models3d/warcross_fx.js
  - window.MODEL_DATA["warcross"] : GLB de la croix de fer (fer noirci, laiton, sceau de cire, mèche allumée)
    avec l'animation « Vol » (un tour complet en bout-à-bout, léger roulis), jouée en boucle par warcross3d.js ;
  - window.FX_SHEETS.warcross : planche WebP de l'explosion (boule de feu dorée en volume, éclat en croix, fumée),
    rendue image par image dans Cycles, fond transparent, 4 colonnes.
Les images intermédiaires restent dans RawModels/fx/warcross/.
Unités : pouces du plateau (la croix mesure un demi-pouce, un peu plus grande que nature pour se lire en jeu).
"""
import base64, math, os, sys, time

import bmesh
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opt = lambda k, d: type(d)(argv[argv.index(k) + 1]) if k in argv else d
SIZE, SAMPLES, FRAMES = opt('--size', 192), opt('--samples', 16), opt('--frames', 16)
COLS = 4
TMP = os.path.join(ROOT, 'RawModels', 'fx', 'warcross'); os.makedirs(TMP, exist_ok=True)
T0 = time.time()
def say(m): print(f'[warcross {time.time() - T0:5.0f}s] {m}', flush=True)


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def mat(name, col, rough=.5, metal=0., emit=None, strength=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    return m


# ======================= 1) La croix =======================
def box(bm, cx, cy, cz, sx, sy, sz, flare=0., axis=None, mi=0):
    """Pavé centré ; flare évase les deux bouts le long de axis (0 = x, 2 = z) : croix pattée."""
    r = bmesh.ops.create_cube(bm, size=1)
    vs = r['verts']
    for v in vs:
        x, y, z = v.co
        k = 1.
        if axis is not None:
            t = abs((x, y, z)[axis]) * 2  # 0 au centre, 1 aux bouts
            k = 1 + flare * t ** 3
        if axis == 0: v.co = (x * sx, y * sy * k, z * sz * k)
        elif axis == 2: v.co = (x * sx * k, y * sy * k, z * sz)
        else: v.co = (x * sx, y * sy, z * sz)
        v.co.x += cx; v.co.y += cy; v.co.z += cz
    for f in {f for v in vs for f in v.link_faces}: f.material_index = mi


def build_cross():
    iron = mat('Fer', (.05, .045, .04), rough=.55, metal=.85)
    brass = mat('Laiton', (.62, .45, .18), rough=.32, metal=1.)
    wax = mat('Cire', (.42, .03, .03), rough=.35)
    fuse = mat('Meche', (.08, .06, .05), rough=.9)
    ember = mat('Braise', (1, .55, .15), rough=.5, emit=(1, .62, .2), strength=18)

    me = bpy.data.meshes.new('WarCross'); bm = bmesh.new()
    # Repère de la croix : Z vers le haut, X pour la traverse, Y l'épaisseur. Centre de masse = croisée, à l'origine.
    box(bm, 0, 0, -.04, .075, .055, .5, flare=.9, axis=2, mi=0)          # fût, pied plus long
    box(bm, 0, 0, .08, .34, .055, .075, flare=.9, axis=0, mi=0)          # traverse
    for x, z in ((0, .21), (0, -.29), (.17, .08), (-.17, .08)):          # embouts de laiton aux quatre bouts
        horiz = x != 0
        box(bm, x, 0, z, .022 if horiz else .13, .085, .13 if horiz else .022, mi=1)
    bmesh.ops.bevel(bm, geom=[e for e in bm.edges], offset=.006, segments=2, affect='EDGES')
    # sceau de cire sur la croisée, des deux côtés, et sa boule de charge en laiton
    for s in (1, -1):
        r = bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=.05, radius2=.044, depth=.018)
        for v in r['verts']:
            v.co = (v.co.x, v.co.z, v.co.y); v.co.y = v.co.y + s * .036; v.co.z += .08
        for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index = 2
    r = bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=.034)
    for v in r['verts']: v.co.z += .08; v.co.y *= 1.4
    for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index = 1
    # mèche courbée au sommet, et sa braise
    pts = [(0, 0, .245), (.01, 0, .27), (.03, 0, .29), (.055, 0, .3)]
    for a, b in zip(pts, pts[1:]):
        mid = [(p + q) / 2 for p, q in zip(a, b)]; d = [q - p for p, q in zip(a, b)]; L = math.dist(a, b)
        r = bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=.007, radius2=.007, depth=L * 1.15)
        rot = math.atan2(d[0], d[2])
        for v in r['verts']:
            x, z = v.co.x, v.co.z
            v.co.x = x * math.cos(rot) + z * math.sin(rot) + mid[0]; v.co.z = -x * math.sin(rot) + z * math.cos(rot) + mid[2]
        for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index = 3
    r = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=.016)
    for v in r['verts']: v.co.x += .058; v.co.z += .301
    for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index = 4
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = False
    ob = bpy.data.objects.new('WarCross', me); bpy.context.scene.collection.objects.link(ob)
    for m in (iron, brass, wax, fuse, ember): me.materials.append(m)
    ob.modifiers.new('Lisse', 'WEIGHTED_NORMAL')
    return ob


def animate_cross(ob):
    """« Vol » : un tour bout-à-bout en 24 images (1 s à 24 i/s) ; le jeu règle la vitesse. Petit roulis en plus."""
    sc = bpy.context.scene; sc.render.fps = 24; sc.frame_start, sc.frame_end = 1, 25
    ob.rotation_mode = 'XYZ'
    for f, ry, rz in ((1, 0, 0), (7, -.5 * math.pi, .18), (13, -math.pi, 0), (19, -1.5 * math.pi, -.18), (25, -2 * math.pi, 0)):
        ob.rotation_euler = (0, ry, rz); ob.keyframe_insert('rotation_euler', frame=f)
    ad = ob.animation_data; ad.action.name = 'Vol'
    for fc in _fcurves(ad.action):
        for k in fc.keyframe_points: k.interpolation = 'LINEAR' if fc.array_index == 1 else 'BEZIER'


def _fcurves(action):
    if hasattr(action, 'fcurves') and len(action.fcurves): return action.fcurves
    out = []   # actions en couches (Blender 4.4+)
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags: out += list(bag.fcurves)
    return out


def export_cross():
    sc = fresh(); ob = build_cross(); animate_cross(ob)
    for o in sc.objects: o.select_set(o == ob)
    bpy.context.view_layer.objects.active = ob
    out = os.path.join(TMP, 'warcross.glb')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_normals=True, export_materials='EXPORT', export_animations=True,
                              export_frame_range=True, export_force_sampling=True, export_extras=False)
    data = open(out, 'rb').read(); say(f'croix : {len(data) / 1e3:.0f} ko, {len(ob.data.polygons)} faces')
    return data


# ======================= 2) L'explosion sacrée =======================
def node(nt, kind, loc, **inp):
    n = nt.nodes.new(kind); n.location = loc
    for k, v in inp.items():
        if k.startswith('_'): setattr(n, k[1:], v)
        else: n.inputs[k].default_value = v
    return n


def build_blast():
    """Boule de feu en volume : bruit 4D × dégradé sphérique, qui gonfle, pâlit puis tourne à la fumée.
    Une seule valeur « progression » (0 → 1, animée) commande toute la matière."""
    sc = bpy.context.scene
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1); ball = bpy.context.object; ball.name = 'Boule'
    m = bpy.data.materials.new('Feu'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); L = nt.links.new
    outn = node(nt, 'ShaderNodeOutputMaterial', (900, 0))
    vol = node(nt, 'ShaderNodeVolumePrincipled', (650, 0))
    prog = node(nt, 'ShaderNodeValue', (-900, 300)); prog.name = prog.label = 'progression'
    tc = node(nt, 'ShaderNodeTexCoord', (-900, 0))
    sph = node(nt, 'ShaderNodeTexGradient', (-650, -150), _gradient_type='SPHERICAL')
    noi = node(nt, 'ShaderNodeTexNoise', (-650, 150), _noise_dimensions='4D', Scale=3.2, Detail=8., Roughness=.68, Distortion=.35)
    wmul = node(nt, 'ShaderNodeMath', (-800, 250), _operation='MULTIPLY'); wmul.inputs[1].default_value = 1.6
    L(prog.outputs[0], wmul.inputs[0]); L(wmul.outputs[0], noi.inputs['W'])
    # silhouette en grumeaux : les coordonnées sont tordues par un gros bruit avant le dégradé sphérique
    warp = node(nt, 'ShaderNodeTexNoise', (-900, -300), _noise_dimensions='4D', Scale=1.3, Detail=3., Roughness=.5)
    L(wmul.outputs[0], warp.inputs['W']); L(tc.outputs['Object'], warp.inputs['Vector'])
    wc = node(nt, 'ShaderNodeVectorMath', (-750, -300), _operation='SUBTRACT'); wc.inputs[1].default_value = (.5, .5, .5); L(warp.outputs['Color'], wc.inputs[0])
    ws = node(nt, 'ShaderNodeVectorMath', (-650, -400), _operation='SCALE'); ws.inputs['Scale'].default_value = .9; L(wc.outputs[0], ws.inputs[0])
    wv = node(nt, 'ShaderNodeVectorMath', (-550, -300), _operation='ADD'); L(tc.outputs['Object'], wv.inputs[0]); L(ws.outputs[0], wv.inputs[1])
    L(wv.outputs[0], sph.inputs['Vector']); L(wv.outputs[0], noi.inputs['Vector'])
    # densité = max(0, sph*3 + bruit*1.1 - 1.55 - prog*0.8) * 9 : assez légère pour laisser voir le cœur
    a = node(nt, 'ShaderNodeMath', (-400, 0), _operation='MULTIPLY_ADD'); a.inputs[1].default_value = 3.
    L(sph.outputs['Fac'], a.inputs[0])
    b = node(nt, 'ShaderNodeMath', (-400, 200), _operation='MULTIPLY_ADD'); b.inputs[1].default_value = 1.1; b.inputs[2].default_value = -1.55
    L(noi.outputs['Fac'], b.inputs[0]); L(b.outputs[0], a.inputs[2])
    pd = node(nt, 'ShaderNodeMath', (-400, 400), _operation='MULTIPLY'); pd.inputs[1].default_value = -.5; L(prog.outputs[0], pd.inputs[0])
    c = node(nt, 'ShaderNodeMath', (-200, 0), _operation='ADD'); L(a.outputs[0], c.inputs[0]); L(pd.outputs[0], c.inputs[1])
    d = node(nt, 'ShaderNodeMath', (0, 0), _operation='MULTIPLY'); d.inputs[1].default_value = 9.; L(c.outputs[0], d.inputs[0])
    dz = node(nt, 'ShaderNodeMath', (150, 0), _operation='MAXIMUM'); dz.inputs[1].default_value = 0.; L(d.outputs[0], dz.inputs[0])
    L(dz.outputs[0], vol.inputs['Density'])
    # chaleur = sph * (1 - prog)^1.5 : cœur blanc-or au début, puis orangé, puis plus rien (fumée)
    inv = node(nt, 'ShaderNodeMath', (-200, 400), _operation='SUBTRACT'); inv.inputs[0].default_value = 1.; L(prog.outputs[0], inv.inputs[1])
    pw = node(nt, 'ShaderNodeMath', (0, 400), _operation='POWER'); pw.inputs[1].default_value = 1.3; L(inv.outputs[0], pw.inputs[0])
    sp2 = node(nt, 'ShaderNodeMath', (0, 250), _operation='POWER'); sp2.inputs[1].default_value = 1.6; L(sph.outputs['Fac'], sp2.inputs[0])
    heat = node(nt, 'ShaderNodeMath', (150, 300), _operation='MULTIPLY'); L(sp2.outputs[0], heat.inputs[0]); L(pw.outputs[0], heat.inputs[1])
    hn = node(nt, 'ShaderNodeMath', (150, 450), _operation='MULTIPLY_ADD'); hn.inputs[1].default_value = .3
    L(noi.outputs['Fac'], hn.inputs[0]); L(heat.outputs[0], hn.inputs[2])
    ramp = node(nt, 'ShaderNodeValToRGB', (350, 350)); cr = ramp.color_ramp
    cr.elements[0].position, cr.elements[0].color = .12, (0, 0, 0, 1)
    cr.elements[1].position, cr.elements[1].color = 1., (1, .97, .85, 1)
    for p, col in ((.22, (.45, .04, .003, 1)), (.36, (1, .25, .01, 1)), (.55, (1, .58, .08, 1)), (.75, (1, .85, .4, 1))):
        e = cr.elements.new(p); e.color = col
    L(hn.outputs[0], ramp.inputs['Fac'])
    es = node(nt, 'ShaderNodeMath', (350, 150), _operation='MULTIPLY'); es.inputs[1].default_value = 10.; L(heat.outputs[0], es.inputs[0])
    L(ramp.outputs['Color'], vol.inputs['Emission Color']); L(es.outputs[0], vol.inputs['Emission Strength'])
    vol.inputs['Color'].default_value = (.3, .27, .24, 1)   # fumée de poudre, presque noire
    vol.inputs['Absorption Color'].default_value = (.05, .05, .05, 1)
    L(vol.outputs[0], outn.inputs['Volume'])
    ball.data.materials.append(m)

    # Éclat en croix : deux lames lumineuses, très brèves, au début seulement (la marque « sacrée » du War-Cross)
    flare_m = bpy.data.materials.new('Eclat'); flare_m.use_nodes = True; ft = flare_m.node_tree; ft.nodes.clear()
    fo = node(ft, 'ShaderNodeOutputMaterial', (600, 0)); em = node(ft, 'ShaderNodeEmission', (300, 0), Color=(1, .9, .6, 1))
    tr = node(ft, 'ShaderNodeBsdfTransparent', (300, 150)); mx = node(ft, 'ShaderNodeMixShader', (450, 0))
    ftc = node(ft, 'ShaderNodeTexCoord', (-400, 0)); fg = node(ft, 'ShaderNodeTexGradient', (-200, 0), _gradient_type='QUADRATIC_SPHERE')
    fmap = node(ft, 'ShaderNodeMapping', (-300, -150)); fmap.inputs['Scale'].default_value = (1, 8, 1)   # lame fine
    ft.links.new(ftc.outputs['Generated'], fmap.inputs['Vector'])
    sub = node(ft, 'ShaderNodeVectorMath', (-250, 100), _operation='SUBTRACT'); sub.inputs[1].default_value = (.5, .5, .5)
    ft.links.new(ftc.outputs['Generated'], sub.inputs[0])
    sc2 = node(ft, 'ShaderNodeVectorMath', (-120, 100), _operation='MULTIPLY'); sc2.inputs[1].default_value = (2, 14, 1)
    ft.links.new(sub.outputs[0], sc2.inputs[0]); ft.links.new(sc2.outputs[0], fg.inputs['Vector'])
    fpow = node(ft, 'ShaderNodeMath', (50, 0), _operation='POWER'); fpow.inputs[1].default_value = 2.
    ft.links.new(fg.outputs['Fac'], fpow.inputs[0]); ft.links.new(fpow.outputs[0], mx.inputs['Fac'])
    fstr = node(ft, 'ShaderNodeValue', (50, -200)); fstr.name = fstr.label = 'eclat'
    ft.links.new(fstr.outputs[0], em.inputs['Strength'])
    ft.links.new(tr.outputs[0], mx.inputs[1]); ft.links.new(em.outputs[0], mx.inputs[2]); ft.links.new(mx.outputs[0], fo.inputs['Surface'])
    blades = []
    for rot, ln in ((0, 2.6), (math.pi / 2, 3.6)):           # traverse plus courte que le fût, comme la croix
        bpy.ops.mesh.primitive_plane_add(size=1); p = bpy.context.object
        p.rotation_euler = (math.pi / 2, rot, 0); p.scale = (ln, 1, 1); p.location.z = .25 if rot == 0 else 0
        p.data.materials.append(flare_m); p.visible_shadow = False; blades.append(p)

    # Animation : progression de 0 à 1 sur toute la planche ; boule qui gonfle vite puis se tasse ; éclat sur 5 images
    n = FRAMES; sc.frame_start, sc.frame_end = 1, n
    for f in range(1, n + 1):
        k = (f - 1) / (n - 1)
        prog.outputs[0].default_value = k ** .85; prog.outputs[0].keyframe_insert('default_value', frame=f)
        s = .45 + 1.25 * (1 - (1 - min(1, k * 1.6)) ** 3) + .2 * k
        ball.scale = (s, s, s * .92); ball.location.z = .6 * k * k; ball.keyframe_insert('scale', frame=f); ball.keyframe_insert('location', frame=f)
        fl = max(0., 1 - k * 4.5); fstr.outputs[0].default_value = 40 * fl * fl; fstr.outputs[0].keyframe_insert('default_value', frame=f)
        for p in blades:
            p.scale.y = p.scale.z = .55 + 1.4 * min(1, k * 5); p.keyframe_insert('scale', frame=f)
            p.hide_render = fl <= 0; p.keyframe_insert('hide_render', frame=f)   # éteint : sinon la lame noire se verrait
    return ball


def render_sheet():
    sc = fresh(); build_blast()
    sc.render.engine = 'CYCLES'; cy = sc.cycles
    cy.samples = SAMPLES; cy.use_denoising = True; cy.volume_bounces = 0; cy.volume_step_rate = 2.5; cy.volume_max_steps = 256; cy.max_bounces = 2; cy.device = 'CPU'
    if '--gpu' in argv:   # la Quadro P520 est plus lente que les 8 cœurs sur ces volumes
      try:
        pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'CUDA'; pr.get_devices()
        if any(d.type == 'CUDA' for d in pr.devices):
            for d in pr.devices: d.use = d.type == 'CUDA'
            cy.device = 'GPU'
      except Exception as e: say(f'pas de CUDA ({e}) : rendu sur le processeur')
    sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = SIZE
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'   # couleurs franches ; l'émission reste modérée pour ne saturer que le cœur
    cam = bpy.data.cameras.new('Cam'); cam.type = 'ORTHO'; cam.ortho_scale = 4.0
    co = bpy.data.objects.new('Cam', cam); sc.collection.objects.link(co); sc.camera = co
    co.location = (0, -10, .55); co.rotation_euler = (math.pi / 2, 0, 0)   # vue de face : le jeu l'affiche en panneau tourné vers la caméra
    w = bpy.data.worlds.new('Monde'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (.02, .02, .025, 1)
    sun = bpy.data.lights.new('Soleil', 'SUN'); sun.energy = 3.; so = bpy.data.objects.new('Soleil', sun); sc.collection.objects.link(so)
    so.rotation_euler = (.9, .3, .6)   # éclaire la fumée par le haut, comme la lumière de la table
    frames = []
    for f in range(1, FRAMES + 1):
        sc.frame_set(f); path = os.path.join(TMP, f'blast_{f:02d}.png'); sc.render.filepath = path; frames.append(path)
        if '--reuse' in argv and os.path.exists(path): continue   # --reuse : garde les images déjà rendues, ne refait que la planche
        bpy.ops.render.render(write_still=True); say(f'explosion : image {f}/{FRAMES} ({cy.device})')
    rows = math.ceil(FRAMES / COLS); W, H = COLS * SIZE, rows * SIZE
    sheet = np.zeros((H, W, 4), np.float32)
    for i, path in enumerate(frames):
        im = bpy.data.images.load(path); px = np.array(im.pixels[:], np.float32).reshape(SIZE, SIZE, 4)   # lignes de bas en haut
        lum = px[..., :3] @ np.array([.3, .55, .15], np.float32)   # un feu qui émet n'a presque pas d'alpha dans Cycles : sa lumière le rend opaque
        px[..., 3] = np.clip(np.maximum(px[..., 3] * 1.8, lum * np.clip((px[..., 3] - .03) / .12, 0, 1) * 1.15), 0, 1)   # et le volume léger doit masquer la figurine
        r, c = i // COLS, i % COLS; sheet[H - (r + 1) * SIZE:H - r * SIZE, c * SIZE:(c + 1) * SIZE] = px
        bpy.data.images.remove(im)
    out = bpy.data.images.new('planche', W, H, alpha=True); out.pixels[:] = sheet.ravel()
    path = os.path.join(TMP, 'warcross_blast.webp'); out.filepath_raw = path; out.file_format = 'WEBP'
    sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.quality = 88; sc.render.image_settings.color_mode = 'RGBA'
    out.save_render(path, scene=sc)
    data = open(path, 'rb').read(); say(f'planche : {W}x{H}, {len(data) / 1e3:.0f} ko')
    return data, rows


glb = export_cross()
sheet, rows = render_sheet()
dst = os.path.join(ROOT, 'models3d', 'warcross_fx.js')
open(dst, 'w').write(
    '// Généré par tools/fx/warcross.py dans Blender : croix War-Cross animée (GLB) et planche de l\'explosion (WebP)\n'
    'window.MODEL_DATA = window.MODEL_DATA || {};\n'
    f'window.MODEL_DATA["warcross"] = ["{base64.b64encode(glb).decode()}"];\n'
    'window.FX_SHEETS = window.FX_SHEETS || {};\n'
    f'window.FX_SHEETS.warcross = {{cols:{COLS}, rows:{rows}, n:{FRAMES}, src:"data:image/webp;base64,{base64.b64encode(sheet).decode()}"}};\n')
say(f'{dst} écrit')
