"""Tirs de fusil à pompe et de Punt Gun, faits dans Blender : bouche à feu, plomb et impact, en planches de sprites.

Usage : blender -b -P tools/fx/shotgun.py -- [--samples 24] [--frames 16]

Sortie : models3d/shotgun_fx.js, qui remplit window.FX_SHEETS :
  - shotgun_muzzle : bouche à feu d'un fusil (langue de flamme en volume, gerbe d'étincelles, fumée de poudre
    qui roule vers l'avant puis se dissipe) ;
  - shotgun_punt   : la même pour le Punt Gun, plus longue, plus large, plus de fumée et une flamme qui dure ;
  - shotgun_pellet : un plomb chauffé à blanc et sa traînée (une image) ;
  - shotgun_hit    : l'impact d'un plomb au sol (éclair, gerbe de terre, poussière).
Tout est rendu dans Cycles, vu de dessus (les tirs se peignent sur le plateau), fond transparent, le coup tiré vers +X.
Chaque planche porte sa taille en pouces (wi × hi) et la position de la bouche (ax, fraction de la largeur depuis la gauche) :
unitpanel.js la pose, tournée dans l'axe du tir, en pouces du plateau.
Les images intermédiaires restent dans RawModels/fx/shotgun/.
"""
import base64, math, os, random, sys, time

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opt = lambda k, d: type(d)(argv[argv.index(k) + 1]) if k in argv else d
SAMPLES, FRAMES = opt('--samples', 12), opt('--frames', 12)
PICK = [int(x) for x in opt('--pick', '').split(',') if x]   # essai : ne rendre que ces images de la bouche à feu, sans rien écrire
ONLY = opt('--only', '')
COLS = 4
PPI = 48                     # pixels par pouce dans les planches
TMP = os.path.join(ROOT, 'RawModels', 'fx', 'shotgun'); os.makedirs(TMP, exist_ok=True)
T0 = time.time()
def say(m): print(f'[shotgun {time.time() - T0:5.0f}s] {m}', flush=True)


# ======================= Outils =======================
def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def node(nt, kind, loc=(0, 0), **inp):
    n = nt.nodes.new(kind); n.location = loc
    for k, v in inp.items():
        if k.startswith('_'): setattr(n, k[1:], v)
        else: n.inputs[k].default_value = v
    return n


def math_node(nt, op, a, b=None, c=None, clamp=False):
    """Nœud Math ; a, b, c : sortie de nœud ou nombre."""
    n = nt.nodes.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
    for i, v in enumerate((a, b, c)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: nt.links.new(v, n.inputs[i])
    return n.outputs[0]


def key_value(sock, frame, v):
    sock.default_value = v; sock.keyframe_insert('default_value', frame=frame)


def volume_mat(name, *, smoke, fire, density, scale=3., seed=0., glow_only=False):
    """Volume en boule (dégradé sphérique × bruit 4D) commandé par une valeur « progression » de 0 à 1 :
    les grumeaux du bord mangent la boule à mesure que la progression monte. fire : émission (0 = fumée seule).
    Renvoie (matériau, socket de progression, socket de chaleur)."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); L = nt.links.new
    out = node(nt, 'ShaderNodeOutputMaterial', (900, 0)); vol = node(nt, 'ShaderNodeVolumePrincipled', (650, 0))
    prog = node(nt, 'ShaderNodeValue', (-900, 300)); prog.label = 'progression'
    hot = node(nt, 'ShaderNodeValue', (-900, 500)); hot.label = 'chaleur'
    tc = node(nt, 'ShaderNodeTexCoord', (-900, 0))
    sph = node(nt, 'ShaderNodeTexGradient', (-650, -150), _gradient_type='SPHERICAL')
    noi = node(nt, 'ShaderNodeTexNoise', (-650, 150), _noise_dimensions='4D', Scale=scale, Detail=4., Roughness=.62, Distortion=.4)
    L(math_node(nt, 'MULTIPLY_ADD', prog.outputs[0], 1.4, seed), noi.inputs['W'])
    L(tc.outputs['Object'], sph.inputs['Vector']); L(tc.outputs['Object'], noi.inputs['Vector'])
    edge = math_node(nt, 'MULTIPLY_ADD', noi.outputs['Fac'], 1.8, -1.45)
    body = math_node(nt, 'MULTIPLY_ADD', sph.outputs['Fac'], 2.3, edge)
    body = math_node(nt, 'ADD', body, math_node(nt, 'MULTIPLY', prog.outputs[0], -.75))
    dens = math_node(nt, 'MULTIPLY', math_node(nt, 'POWER', math_node(nt, 'MAXIMUM', body, 0.), 1.6), density)   # bord fondu, pas découpé
    L(dens, vol.inputs['Density'])
    vol.inputs['Color'].default_value = (0, 0, 0, 1) if glow_only else (*smoke, 1)   # flamme : elle brille et assombrit, sans renvoyer le soleil
    vol.inputs['Absorption Color'].default_value = (*[c * .6 for c in smoke], 1)
    if fire:
        # chaleur au cœur : blanc-or au centre, orangé au bord, rouge sombre en refroidissant
        heat = math_node(nt, 'MULTIPLY', sph.outputs['Fac'], hot.outputs[0])
        hn = math_node(nt, 'MULTIPLY_ADD', noi.outputs['Fac'], .5, heat)
        ramp = node(nt, 'ShaderNodeValToRGB', (350, 350)); cr = ramp.color_ramp
        cr.elements[0].position, cr.elements[0].color = .28, (0, 0, 0, 1)
        cr.elements[1].position, cr.elements[1].color = 1., (1, .97, .88, 1)
        for p, col in ((.4, (.45, .05, .005, 1)), (.55, (1, .28, .02, 1)), (.72, (1, .6, .12, 1)), (.88, (1, .85, .48, 1))):
            e = cr.elements.new(p); e.color = col
        L(hn, ramp.inputs['Fac'])
        L(ramp.outputs['Color'], vol.inputs['Emission Color'])
        L(math_node(nt, 'MULTIPLY', heat, fire), vol.inputs['Emission Strength'])
    L(vol.outputs[0], out.inputs['Volume'])
    return m, prog.outputs[0], hot.outputs[0]


def emit_mat(name, col, *, streak=False):
    """Émission pure ; streak : s'efface le long de X (coordonnées générées), pour les traînées. Renvoie (matériau, force)."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); L = nt.links.new
    out = node(nt, 'ShaderNodeOutputMaterial', (600, 0)); em = node(nt, 'ShaderNodeEmission', (300, 0), Color=(*col, 1))
    strength = node(nt, 'ShaderNodeValue', (0, -200)); strength.label = 'force'; L(strength.outputs[0], em.inputs['Strength'])
    if streak:
        tr = node(nt, 'ShaderNodeBsdfTransparent', (300, 150)); mx = node(nt, 'ShaderNodeMixShader', (450, 0))
        tc = node(nt, 'ShaderNodeTexCoord', (-400, 0)); sep = node(nt, 'ShaderNodeSeparateXYZ', (-200, 0))
        L(tc.outputs['Generated'], sep.inputs[0])
        L(math_node(nt, 'POWER', sep.outputs['X'], 2.2), mx.inputs['Fac'])       # transparent à la queue, plein à la tête
        L(tr.outputs[0], mx.inputs[1]); L(em.outputs[0], mx.inputs[2]); L(mx.outputs[0], out.inputs['Surface'])
    else:
        L(em.outputs[0], out.inputs['Surface'])
    return m, strength.outputs[0]


def blob(name, material, loc, size):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1, location=loc); o = bpy.context.object
    o.name = name; o.scale = size; o.data.materials.append(material); o.visible_shadow = False
    return o


def key_obj(o, f, loc=None, scale=None, rot=None):
    if loc is not None: o.location = loc; o.keyframe_insert('location', frame=f)
    if scale is not None: o.scale = scale; o.keyframe_insert('scale', frame=f)
    if rot is not None: o.rotation_euler = rot; o.keyframe_insert('rotation_euler', frame=f)


def setup_render(sc, x0, x1, y0, y1):
    """Caméra orthogonale au-dessus du plateau, cadrée sur [x0, x1] × [y0, y1] pouces ; lumière rasante et ciel sombre."""
    sc.render.engine = 'CYCLES'; cy = sc.cycles
    cy.samples = SAMPLES; cy.use_denoising = True; cy.volume_bounces = 0; cy.max_bounces = 2; cy.device = 'CPU'
    cy.volume_step_rate = 4.; cy.volume_max_steps = 96
    if '--gpu' in argv:   # petite carte : souvent plus lente que le processeur sur ces volumes
        try:
            pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'CUDA'; pr.get_devices()
            if any(d.type == 'CUDA' for d in pr.devices):
                for d in pr.devices: d.use = d.type == 'CUDA'
                cy.device = 'GPU'
        except Exception as e: say(f'pas de CUDA ({e}) : rendu sur le processeur')
    say(f'rendu {cy.device}, débruitage {cy.denoiser}')
    W, H = round((x1 - x0) * PPI), round((y1 - y0) * PPI)
    sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = W, H
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = -.2
    cam = bpy.data.cameras.new('Cam'); cam.type = 'ORTHO'; cam.ortho_scale = max(x1 - x0, y1 - y0)
    cam.clip_start, cam.clip_end = .1, 40
    co = bpy.data.objects.new('Cam', cam); sc.collection.objects.link(co); sc.camera = co
    co.location = ((x0 + x1) / 2, (y0 + y1) / 2, 12); co.rotation_euler = (0, 0, 0)   # regarde vers le bas, +Y en haut de l'image
    sun = bpy.data.lights.new('Soleil', 'SUN'); sun.energy = 3.2; sun.angle = .3
    so = bpy.data.objects.new('Soleil', sun); sc.collection.objects.link(so); so.rotation_euler = (.75, -.35, .4)
    w = bpy.data.worlds.new('Monde'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (.12, .115, .11, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = .8
    return W, H


def render_frames(sc, tag, n):
    paths = []
    for f in range(1, n + 1):
        sc.frame_set(f); p = os.path.join(TMP, f'{tag}_{f:02d}.png'); sc.render.filepath = p
        bpy.ops.render.render(write_still=True); paths.append(p); say(f'{tag} : image {f}/{n} ({sc.cycles.device})')
    return paths


def assemble(sc, tag, paths, W, H, cols):
    """Planche WebP : cols colonnes, images de W × H, la première en haut à gauche."""
    n = len(paths); rows = math.ceil(n / cols); SW, SH = cols * W, rows * H
    sheet = np.zeros((SH, SW, 4), np.float32)
    for i, p in enumerate(paths):
        im = bpy.data.images.load(p); px = np.array(im.pixels[:], np.float32).reshape(H, W, 4)   # lignes de bas en haut
        r, c = i // cols, i % cols; sheet[SH - (r + 1) * H:SH - r * H, c * W:(c + 1) * W] = px
        bpy.data.images.remove(im)
    out = bpy.data.images.new('planche', SW, SH, alpha=True); out.pixels[:] = sheet.ravel()
    path = os.path.join(TMP, f'{tag}.webp'); out.filepath_raw = path; out.file_format = 'WEBP'
    sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.quality = 86; sc.render.image_settings.color_mode = 'RGBA'
    out.save_render(path, scene=sc)
    data = open(path, 'rb').read(); say(f'{tag} : planche {SW}x{SH}, {len(data) / 1e3:.0f} ko')
    return data, rows


# ======================= 1) Bouche à feu =======================
def muzzle(tag, S, *, flame_frames, smoke_puffs, sparks, seed):
    """Coup tiré depuis l'origine vers +X. S : échelle (1 = fusil à pompe). La planche couvre FRAMES images sur ~1,1 s de jeu."""
    sc = fresh(); rnd = random.Random(seed); n = FRAMES; sc.frame_start, sc.frame_end = 1, n
    # langue de flamme : un long fuseau qui jaillit, et un bouquet plus large juste devant la bouche
    fire_m, fprog, fhot = volume_mat('Flamme', smoke=(.25, .2, .17), fire=13., density=18., scale=3.2, seed=seed * .37, glow_only=True)
    tongue = blob('Langue', fire_m, (0, 0, 0), (1, 1, 1))
    petal = blob('Bouquet', fire_m, (0, 0, 0), (1, 1, 1))
    sides = [(blob(f'Cote{i}', fire_m, (0, 0, 0), (1, 1, 1)), a) for i, a in enumerate((.32, -.3))]   # gerbe en éventail
    # fumée de poudre : plusieurs bouffées, poussées vers l'avant puis freinées
    smoke_m, sprog, shot = volume_mat('Fumee', smoke=(.62, .6, .57), fire=2., density=5., scale=4.2, seed=seed * .71)
    puffs = []
    for i in range(smoke_puffs):
        a = (rnd.random() - .5) * .55; d = S * (.35 + 1.7 * i / max(1, smoke_puffs - 1)) * (.85 + .3 * rnd.random())
        o = blob(f'Bouffee{i}', smoke_m, (0, 0, 0), (1, 1, 1))
        o.rotation_euler = (rnd.random() * 6.3, rnd.random() * 6.3, rnd.random() * 6.3)
        puffs.append((o, d, a, (.45 + .35 * rnd.random()) * S, rnd.random() * .25))
    # étincelles : grains de poudre brûlants projetés en cône
    sp_m, sp_force = emit_mat('Etincelle', (1, .72, .3), streak=True)
    flies = []
    for i in range(sparks):
        bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.object; o.data.materials.append(sp_m); o.visible_shadow = False
        for v in o.data.vertices: v.co.x += .5            # origine à la queue, tête vers +X
        a = (rnd.random() - .5) * .6; sp = S * (1.4 + 1.8 * rnd.random())
        flies.append((o, a, sp, .022 + .014 * rnd.random()))
    for f in range(1, n + 1):
        k = (f - 1) / (n - 1)                              # 0 → 1 sur ~1,1 s
        t = k * 1.1
        # flamme : pleine taille en 2 images, puis s'éteint (flame_frames images)
        fl = max(0., 1 - (f - 1) / flame_frames)
        g = min(1., (f) / 2)
        key_value(fprog, f, .15 + .75 * (1 - fl)); key_value(fhot, f, 1.2 * fl ** .7)
        L = S * (1.2 + .5 * g); key_obj(tongue, f, loc=(L * .62, 0, .9 * S), scale=(L * .7 * max(.05, g), S * .3 * max(.1, g) * (.6 + .4 * fl), S * .25))
        key_obj(petal, f, loc=(S * .3, 0, .9 * S), scale=(S * .42 * max(.1, g), S * .42 * max(.1, g), S * .3))
        for o, a in sides:
            Ls = L * .6; key_obj(o, f, loc=(Ls * .55 * math.cos(a) + S * .15, Ls * .55 * math.sin(a), .85 * S), rot=(0, 0, a),
                                 scale=(Ls * .55 * max(.05, g), S * .2 * max(.1, g) * (.5 + .5 * fl), S * .2))
        for o in (tongue, petal, *[o for o, _ in sides]): o.hide_render = fl <= 0; o.keyframe_insert('hide_render', frame=f)
        # fumée : gonfle vite, avance en ralentissant, s'éclaircit et se défait
        ease = 1 - (1 - min(1, t / .45)) ** 3
        key_value(sprog, f, .1 + .85 * k ** .8); key_value(shot, f, max(0., 1 - k * 6) * .9)
        for o, d, a, r, lag in puffs:
            e = max(0., min(1, (t - lag * .3) / .5)); e = 1 - (1 - e) ** 3
            dd = d * (.35 + .65 * e) + S * .25 * k
            key_obj(o, f, loc=(dd * math.cos(a), dd * math.sin(a), 0), scale=[r * (.12 + 1.05 * ease + .45 * k) * q for q in (1.2, 1, .6)])
        # étincelles : 4 premières images seulement
        key_value(sp_force, f, 4.5 * max(0., 1 - (f - 1) / 4))
        for o, a, sp, w in flies:
            dist = sp * min(1, t / .25) ** .7
            key_obj(o, f, loc=(S * .3 + dist * math.cos(a), dist * math.sin(a), 1.4 * S), rot=(0, 0, a), scale=(S * .35 * (1 - .5 * k), w * S, 1))
            o.hide_render = f > 4; o.keyframe_insert('hide_render', frame=f)
    x0, x1, h = -.5 * S, 3.9 * S, 1.55 * S
    W, H = setup_render(sc, x0, x1, -h, h)
    if PICK:
        for f in PICK:
            sc.frame_set(f); sc.render.filepath = os.path.join(TMP, f'essai_{tag}_{f:02d}.png'); bpy.ops.render.render(write_still=True); say(f'essai {tag} {f}')
        return None
    data, rows = assemble(sc, tag, render_frames(sc, tag, n), W, H, COLS)
    return data, dict(cols=COLS, rows=rows, n=n, fw=W, fh=H, wi=round(x1 - x0, 3), hi=round(2 * h, 3), ax=round(-x0 / (x1 - x0), 4), dur=1.1)


# ======================= 2) Le plomb =======================
def pellet():
    sc = fresh(); sc.frame_start = sc.frame_end = 1
    trail_m, tf = emit_mat('Trainee', (1, .78, .42), streak=True); key_value(tf, 1, 7)
    bpy.ops.mesh.primitive_plane_add(size=1); tr = bpy.context.object; tr.data.materials.append(trail_m)
    tr.scale = (1.3, .07, 1); tr.location = (-.65, 0, 0)
    halo_m, hf = emit_mat('Halo', (1, .6, .25), streak=True); key_value(hf, 1, 2.5)
    bpy.ops.mesh.primitive_plane_add(size=1); ha = bpy.context.object; ha.data.materials.append(halo_m)
    ha.scale = (.7, .2, 1); ha.location = (-.3, 0, -.05)
    ball_m, bf = emit_mat('Plomb', (1, .95, .82)); key_value(bf, 1, 9)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.06, location=(0, 0, .05)); b = bpy.context.object; b.data.materials.append(ball_m)
    b.scale = (1.25, 1, 1)
    x0, x1, h = -1.45, .15, .2
    W, H = setup_render(sc, x0, x1, -h, h)
    data, rows = assemble(sc, 'pellet', render_frames(sc, 'pellet', 1), W, H, 1)
    return data, dict(cols=1, rows=1, n=1, fw=W, fh=H, wi=round(x1 - x0, 3), hi=2 * h, ax=round(-x0 / (x1 - x0), 4))


# ======================= 3) L'impact =======================
def impact(n=8):
    """Plomb qui frappe le sol en venant de -X : éclair, terre projetée vers l'avant, poussière qui retombe (~0,55 s)."""
    sc = fresh(); rnd = random.Random(7); sc.frame_start, sc.frame_end = 1, n
    dust_m, dprog, dhot = volume_mat('Poussiere', smoke=(.5, .42, .31), fire=6., density=14., scale=3.4, seed=2.3)
    cloud = blob('Nuage', dust_m, (0, 0, 0), (1, 1, 1)); spray = blob('Gerbe', dust_m, (0, 0, 0), (1, 1, 1))
    spray.rotation_euler = (1.1, .4, 2.)
    fl_m, ff = emit_mat('Eclair', (1, .9, .65))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.12); flash = bpy.context.object; flash.data.materials.append(fl_m); flash.visible_shadow = False
    clods = []
    clod_m = bpy.data.materials.new('Motte'); clod_m.use_nodes = True
    clod_m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.12, .085, .055, 1)
    for i in range(9):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=.025 + .02 * rnd.random()); o = bpy.context.object
        o.data.materials.append(clod_m); a = (rnd.random() - .5) * 2.4; d = .25 + .35 * rnd.random(); clods.append((o, a, d))
    for f in range(1, n + 1):
        k = (f - 1) / (n - 1); e = 1 - (1 - k) ** 2.5
        key_value(dprog, f, .12 + .8 * k); key_value(dhot, f, max(0., 1 - k * 4) * .8)
        key_obj(cloud, f, loc=(.05 * k, 0, .1), scale=(.12 + .3 * e, .12 + .28 * e, .12))
        key_obj(spray, f, loc=(.12 + .12 * e, 0, .15), scale=(.08 + .25 * e, .06 + .14 * e, .1))
        key_value(ff, f, 30 * max(0., 1 - (f - 1) / 2)); flash.hide_render = f > 2; flash.keyframe_insert('hide_render', frame=f)
        key_obj(flash, f, scale=[.6 + .6 * k] * 3)
        for o, a, d in clods:
            key_obj(o, f, loc=(d * e * math.cos(a) + .05, d * e * math.sin(a), .1))
    h = .55; x0, x1 = -.45, .65
    W, H = setup_render(sc, x0, x1, -h, h)
    data, rows = assemble(sc, 'hit', render_frames(sc, 'hit', n), W, H, 4)
    return data, dict(cols=4, rows=rows, n=n, fw=W, fh=H, wi=round(x1 - x0, 3), hi=2 * h, ax=round(-x0 / (x1 - x0), 4), dur=.55)


if PICK:
    muzzle(ONLY or 'muzzle', 1.6 if ONLY == 'punt' else 1., flame_frames=3, smoke_puffs=6, sparks=12, seed=3); sys.exit(0)
sheets = {
    'shotgun_muzzle': muzzle('muzzle', 1., flame_frames=3, smoke_puffs=6, sparks=12, seed=3),
    'shotgun_punt': muzzle('punt', 1.6, flame_frames=5, smoke_puffs=10, sparks=22, seed=11),
    'shotgun_pellet': pellet(),
    'shotgun_hit': impact(),
}
dst = os.path.join(ROOT, 'models3d', 'shotgun_fx.js')
with open(dst, 'w') as fh:
    fh.write('// Généré par tools/fx/shotgun.py dans Blender : bouches à feu (fusil, Punt Gun), plomb et impact, en planches WebP vues de dessus\n'
             'window.FX_SHEETS = window.FX_SHEETS || {};\n')
    for k, (data, meta) in sheets.items():
        fields = ', '.join(f'{a}:{b}' for a, b in meta.items())
        fh.write(f'window.FX_SHEETS.{k} = {{{fields}, src:"data:image/webp;base64,{base64.b64encode(data).decode()}"}};\n')
say(f'{dst} écrit')
