"""Goblin Gunship previs: Copperworks Scrap Hour arena, chopper strafes the
airship boss, airship breaks apart and explodes. Builds previs.blend.
Run: python3 tools/previs/boss_blimp_explosion.py  (needs the bpy module, Blender 4.2+)
Then: PREVIS_OUT=tools/previs python3 tools/previs/render.py"""
import os, bpy, bmesh, math, random
from mathutils import Vector, Euler, Matrix

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art') + '/'
M = ROOT + 'models/'
T = ROOT + 'textures/'
OUT = os.environ.get('PREVIS_OUT', os.path.dirname(os.path.abspath(__file__))) + '/'
FPS, F0, F1 = 24, 1, 168
BOOM = 84            # main detonation frame
rng = random.Random(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.fps = FPS
S.frame_start, S.frame_end = F0, F1
col = S.collection


# ---------------------------------------------------------------- helpers
def link(o, c=None):
    (c or col).objects.link(o)
    return o


def new_coll(name, parent=None, hide=False):
    c = bpy.data.collections.new(name)
    (parent or col).children.link(c)
    return c


def import_glb(name, into):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=M + name + '.glb')
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        into.objects.link(o)
    return new


SRC = new_coll('_sources')
_src = {}


def source(name):
    """GLB imported once into a hidden collection; return that collection."""
    if name not in _src:
        c = new_coll('src_' + name, SRC)
        import_glb(name, c)
        _src[name] = c
    return _src[name]


SET = new_coll('Set')


def inst(name, loc, rot_z=0.0, s=1.0, c=None):
    e = bpy.data.objects.new(name, None)
    e.instance_type = 'COLLECTION'
    e.instance_collection = source(name)
    e.location = loc
    e.rotation_euler = (0, 0, rot_z)
    e.scale = (s, s, s)
    return link(e, c or SET)


def key(o, f, **kw):
    for k, v in kw.items():
        setattr(o, k, v)
        o.keyframe_insert(k, frame=f)


def linear(o):
    ad = o.animation_data
    if ad and ad.action:
        for fc in fcurves(ad.action):
            for p in fc.keyframe_points:
                p.interpolation = 'LINEAR'


def fcurves(action):
    if hasattr(action, 'fcurves') and not hasattr(action, 'layers'):
        return action.fcurves
    out = []
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                out.extend(bag.fcurves)
    return out


def ico(name, r=1.0, sub=3, c=None):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return link(bpy.data.objects.new(name, me), c)


def ease_out(k):
    return 1 - (1 - k) ** 3


# ---------------------------------------------------------------- materials
def mat_image(name, path, scale=1.0, alpha=False, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes['Principled BSDF']
    tx = nt.nodes.new('ShaderNodeTexImage')
    tx.image = bpy.data.images.load(path)
    tx.interpolation = 'Closest' if alpha else 'Linear'
    if scale != 1.0:
        tc = nt.nodes.new('ShaderNodeTexCoord')
        mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = scale if isinstance(scale, tuple) else (scale,) * 3
        nt.links.new(tc.outputs['UV'], mp.inputs['Vector'])
        nt.links.new(mp.outputs['Vector'], tx.inputs['Vector'])
    nt.links.new(tx.outputs['Color'], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = 0.55
    if alpha:
        nt.links.new(tx.outputs['Alpha'], bs.inputs['Alpha'])
    if emit:
        nt.links.new(tx.outputs['Color'], bs.inputs['Emission Color'])
        bs.inputs['Emission Strength'].default_value = emit
    return m


def mat_fire():
    """Emission driven by object colour: R = heat (0..1), A = opacity."""
    m = bpy.data.materials.new('fireball')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    oi = nt.nodes.new('ShaderNodeObjectInfo')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nz = nt.nodes.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 2.2
    nz.inputs['Detail'].default_value = 6
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(oi.outputs['Color'], sep.inputs['Color'])
    # heat-weighted noise -> colour ramp
    nmap = nt.nodes.new('ShaderNodeMath'); nmap.operation = 'MULTIPLY_ADD'
    nt.links.new(nz.outputs['Fac'], nmap.inputs[0]); nmap.inputs[1].default_value = 1.1
    nmap.inputs[2].default_value = -0.1
    add = nt.nodes.new('ShaderNodeMath'); add.operation = 'MULTIPLY'
    nt.links.new(nmap.outputs[0], add.inputs[0])
    nt.links.new(sep.outputs['Red'], add.inputs[1])
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    cr = ramp.color_ramp
    cr.elements[0].position = 0.12; cr.elements[0].color = (0.04, 0.008, 0.004, 1)
    cr.elements[1].position = 0.92; cr.elements[1].color = (1.0, 0.9, 0.6, 1)
    e = cr.elements.new(0.32); e.color = (0.75, 0.1, 0.01, 1)
    e = cr.elements.new(0.55); e.color = (1.0, 0.38, 0.03, 1)
    e = cr.elements.new(0.75); e.color = (1.0, 0.65, 0.15, 1)
    div = nt.nodes.new('ShaderNodeMath'); div.operation = 'MULTIPLY'
    nt.links.new(add.outputs[0], div.inputs[0]); div.inputs[1].default_value = 1.0
    nt.links.new(div.outputs[0], ramp.inputs['Fac'])
    em = nt.nodes.new('ShaderNodeEmission')
    nt.links.new(ramp.outputs['Color'], em.inputs['Color'])
    st = nt.nodes.new('ShaderNodeMath'); st.operation = 'MULTIPLY'
    nt.links.new(sep.outputs['Red'], st.inputs[0]); st.inputs[1].default_value = 7
    nt.links.new(st.outputs[0], em.inputs['Strength'])
    # dark sooty surface where heat is low
    soot = nt.nodes.new('ShaderNodeBsdfDiffuse')
    soot.inputs['Color'].default_value = (0.035, 0.03, 0.028, 1)
    addsh = nt.nodes.new('ShaderNodeAddShader')
    nt.links.new(em.outputs[0], addsh.inputs[0]); nt.links.new(soot.outputs[0], addsh.inputs[1])
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.55
    # alpha = A * (1 - facing edge) so silhouettes are soft
    inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1
    nt.links.new(lw.outputs['Fresnel'], inv.inputs[1])
    al = nt.nodes.new('ShaderNodeMath'); al.operation = 'MULTIPLY'
    nt.links.new(inv.outputs[0], al.inputs[0]); nt.links.new(sep.outputs['Blue'], al.inputs[1])
    # Blue channel carries opacity (alpha channel of object colour is unreliable in viewport)
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(al.outputs[0], mix.inputs['Fac'])
    nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(addsh.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    return m


def mat_smoke():
    """Object colour: B = opacity, G = shade."""
    m = bpy.data.materials.new('smoke')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    oi = nt.nodes.new('ShaderNodeObjectInfo')
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(oi.outputs['Color'], sep.inputs['Color'])
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.6; nz.inputs['Detail'].default_value = 5
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    sh = nt.nodes.new('ShaderNodeMath'); sh.operation = 'MULTIPLY'
    nt.links.new(nz.outputs['Fac'], sh.inputs[0]); nt.links.new(sep.outputs['Green'], sh.inputs[1])
    comb = nt.nodes.new('ShaderNodeCombineColor')
    for i in range(3):
        nt.links.new(sh.outputs[0], comb.inputs[i])
    df = nt.nodes.new('ShaderNodeBsdfDiffuse')
    nt.links.new(comb.outputs[0], df.inputs['Color'])
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.5
    inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1
    nt.links.new(lw.outputs['Fresnel'], inv.inputs[1])
    al = nt.nodes.new('ShaderNodeMath'); al.operation = 'MULTIPLY'
    nt.links.new(inv.outputs[0], al.inputs[0]); nt.links.new(sep.outputs['Blue'], al.inputs[1])
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(al.outputs[0], mix.inputs['Fac'])
    nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(df.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    return m


def mat_emit(name, rgb, strength, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (*rgb, 1)
    em.inputs['Strength'].default_value = strength
    if alpha < 1:
        tr = nt.nodes.new('ShaderNodeBsdfTransparent')
        lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.6
        inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1
        nt.links.new(lw.outputs['Facing'], inv.inputs[1])
        al = nt.nodes.new('ShaderNodeMath'); al.operation = 'MULTIPLY'
        nt.links.new(inv.outputs[0], al.inputs[0]); al.inputs[1].default_value = alpha
        add = nt.nodes.new('ShaderNodeAddShader')
        mix = nt.nodes.new('ShaderNodeMixShader')
        nt.links.new(al.outputs[0], mix.inputs['Fac'])
        nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(em.outputs[0], add.inputs[0])
        nt.links.new(tr.outputs[0], add.inputs[1]); nt.links.new(add.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs['Surface'])
    else:
        nt.links.new(em.outputs[0], out.inputs['Surface'])
    return m


FIRE, SMOKE = mat_fire(), mat_smoke()
TRACER = mat_emit('tracer', (1.0, 0.75, 0.25), 40)
SPARK = mat_emit('spark', (1.0, 0.85, 0.5), 60)
BEAM = {c: mat_emit('beam_' + c, rgb, 3.0, 0.07) for c, rgb in
        (('pink', (1.0, 0.2, 0.7)), ('cyan', (0.2, 0.8, 1.0)), ('amber', (1.0, 0.65, 0.2)))}


# ---------------------------------------------------------------- world + render
W = bpy.data.worlds.new('night')
S.world = W
W.use_nodes = True
wn = W.node_tree
bg = wn.nodes['Background']
grad = wn.nodes.new('ShaderNodeTexGradient')
tcw = wn.nodes.new('ShaderNodeTexCoord')
sepw = wn.nodes.new('ShaderNodeSeparateXYZ')
wn.links.new(tcw.outputs['Generated'], sepw.inputs[0])
rampw = wn.nodes.new('ShaderNodeValToRGB')
wn.links.new(sepw.outputs['Z'], rampw.inputs[0])
rampw.color_ramp.elements[0].position = 0.48
rampw.color_ramp.elements[0].color = (0.10, 0.05, 0.06, 1)
rampw.color_ramp.elements[1].position = 0.75
rampw.color_ramp.elements[1].color = (0.015, 0.02, 0.06, 1)
wn.links.new(rampw.outputs[0], bg.inputs['Color'])
bg.inputs['Strength'].default_value = 0.6

R = S.render
R.engine = 'CYCLES'
R.resolution_x, R.resolution_y = 1280, 720
R.use_persistent_data = True
cy = S.cycles
cy.device = 'CPU'
cy.samples = 8
cy.use_adaptive_sampling = True
cy.adaptive_threshold = 0.05
cy.use_denoising = True
cy.max_bounces = 4
cy.diffuse_bounces = 2
cy.glossy_bounces = 1
cy.transmission_bounces = 2
cy.transparent_max_bounces = 10
cy.caustics_reflective = cy.caustics_refractive = False
cy.sample_clamp_indirect = 4
S.view_settings.view_transform = 'AgX'
S.view_settings.look = 'AgX - Punchy'
S.view_settings.exposure = 0.3

# ---------------------------------------------------------------- arena
FLOOR_MAT = mat_image('arena_deck', T + 'floor_arena_deck.png', scale=(44 / 8, 160 / 8, 1))
FLOOR_MAT.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.72
bpy.ops.mesh.primitive_plane_add(size=1)
fl = bpy.context.active_object
fl.name = 'arena_floor'
fl.scale = (44, 160, 1)
fl.location = (0, 45, 0)
fl.data.materials.append(FLOOR_MAT)
for c in list(fl.users_collection):
    c.objects.unlink(fl)
SET.objects.link(fl)

# outer ground beyond the stands
DIRT = bpy.data.materials.new('outer_ground')
DIRT.use_nodes = True
DIRT.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.06, 0.035, 0.025, 1)
bpy.ops.mesh.primitive_plane_add(size=1)
og = bpy.context.active_object
og.name = 'outer_ground'
og.scale = (220, 260, 1)
og.location = (0, 60, -0.05)
og.data.materials.append(DIRT)
for c in list(og.users_collection):
    c.objects.unlink(og)
SET.objects.link(og)

# bleachers both sides; model is 3 deep (x) x 8 long (y) x 3 tall, scaled x2
BS = 2.2
for side in (-1, 1):
    for i in range(9):
        y = -14 + i * 8 * BS
        inst('env_bleacher', (side * (22 + 1.5 * BS), y, 0), math.pi if side > 0 else 0, BS)

# crowd: fan sprite cards on the bleacher rows (8x4 sheet: rows 1-2 pose A, 3-4 pose B)
CROWD_MAT = mat_image('crowd_fans', T + 'crowd_fans.png', alpha=True)
CROWD_MAT.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.9


def crowd_mesh(name, side, phase):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new()
    r = random.Random(hash((side, phase)) & 0xffff)
    for row in range(4):
        x = side * (22 + 1.2 + row * 1.45)
        z = 2.3 + row * 1.25
        y = -16.0
        while y < 125:
            y += r.uniform(0.85, 1.25)
            if r.random() < 0.5:
                continue          # the other phase group fills these gaps
            w, h = 1.35, 1.9
            cell = r.randrange(8)
            prow = r.randrange(2) + (2 if phase else 0)
            u0, u1 = cell / 8, (cell + 1) / 8
            v1, v0 = 1 - prow / 4, 1 - (prow + 1) / 4
            vs = [bm.verts.new((x, y - w / 2, z)), bm.verts.new((x, y + w / 2, z)),
                  bm.verts.new((x, y + w / 2, z + h)), bm.verts.new((x, y - w / 2, z + h))]
            if side > 0:
                vs = [vs[1], vs[0], vs[3], vs[2]]
                uvs = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
            else:
                uvs = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
            f = bm.faces.new(vs)
            for lp, uv in zip(f.loops, uvs):
                lp[uvl].uv = uv
    bm.to_mesh(me)
    bm.free()
    o = link(bpy.data.objects.new(name, me), SET)
    me.materials.append(CROWD_MAT)
    return o


CROWD = []
for side in (-1, 1):
    for ph in (0, 1):
        CROWD.append((crowd_mesh(f'crowd_{"L" if side < 0 else "R"}{ph}', side, ph), ph))

# far end: jumbotron + show set
inst('env_jumbotron', (0, 128, 0), 0, 4.2)
for x in (-14, 14):
    inst('env_show_billboard', (x * 1.25, 124, 0), 0, 2.0)
# spotlight rigs at the stand ends
for x in (-30, 30):
    for y in (-6, 60, 118):
        inst('env_show_spotlight', (x, y, 0), math.pi / 2 if x < 0 else -math.pi / 2, 1.2)
# industrial skyline behind the stands
for side in (-1, 1):
    for i, n in enumerate(['env_copper_gantry', 'env_copper_tank', 'env_copper_chimney',
                           'env_slag_pourtower', 'env_copper_tank', 'env_copper_gantry',
                           'env_copper_chimney', 'env_slag_spire', 'env_copper_tank']):
        inst(n, (side * (44 + rng.uniform(0, 10)), -10 + i * 16 + rng.uniform(-3, 3), 0),
             rng.uniform(0, math.tau), rng.uniform(1.6, 2.3))
# floor clutter at the edges of play
for (x, y, n, s) in [(-16, 6, 'env_crates', 1.3), (17, 30, 'env_barrel_hazard', 1.6),
                     (-15, 44, 'env_scrap_heap', 1.2), (16, 70, 'env_crates', 1.4),
                     (-17, 86, 'env_barrel_hazard', 1.6), (14, -4, 'env_show_camera', 0.9),
                     (-12, 104, 'env_flame_jet', 1.5), (12, 104, 'env_flame_jet', 1.5)]:
    inst(n, (x, y, 0), rng.uniform(0, math.tau), s)

# ---------------------------------------------------------------- lights
def light(name, kind, loc, energy, rgb, **kw):
    ld = bpy.data.lights.new(name, kind)
    ld.energy = energy
    ld.color = rgb
    for k, v in kw.items():
        setattr(ld, k, v)
    o = link(bpy.data.objects.new(name, ld), SET)
    o.location = loc
    return o


sun = light('moon_key', 'SUN', (0, 0, 50), 1.1, (0.65, 0.72, 1.0), angle=0.1)
sun.rotation_euler = (math.radians(52), 0, math.radians(-35))
rim = light('arena_rim', 'SUN', (0, 0, 50), 1.6, (1.0, 0.6, 0.35), angle=0.2)
rim.rotation_euler = (math.radians(70), 0, math.radians(170))
# stadium wash + coloured show spots on the floor
light('wash_L', 'AREA', (-18, 30, 26), 2500, (1.0, 0.85, 0.7), size=30).rotation_euler = (0, math.radians(-35), 0)
light('wash_R', 'AREA', (18, 30, 26), 2500, (1.0, 0.85, 0.7), size=30).rotation_euler = (0, math.radians(35), 0)
SPOTS = []
for i, (x, y, c) in enumerate([(-30, -6, 'pink'), (30, -6, 'cyan'), (-30, 60, 'amber'),
                               (30, 60, 'pink'), (-30, 118, 'cyan'), (30, 118, 'amber')]):
    rgb = {'pink': (1.0, 0.25, 0.7), 'cyan': (0.25, 0.8, 1.0), 'amber': (1.0, 0.65, 0.25)}[c]
    sp = light(f'show_spot_{i}', 'SPOT', (x * 0.95, y, 14), 20000, rgb,
               spot_size=math.radians(16), spot_blend=0.4)
    # visible beam: long thin cone, tip at the lamp
    SPOTS.append(sp)
    # sky searchlight behind the stands
    me = bpy.data.meshes.new(f'beam_{i}')
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=20, radius1=0.4, radius2=3.2, depth=90)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, 45))
    bm.to_mesh(me); bm.free()
    beam = link(bpy.data.objects.new(f'searchlight_{i}', me), SET)
    me.materials.append(BEAM[c])
    beam.location = (x * 1.25, y + 8, 2)
    for f in range(F0, F1 + 1, 12):
        ph = f / 24 * 0.8 + i * 1.7
        key(beam, f, rotation_euler=Euler((math.sin(ph) * 0.35, -math.copysign(0.3, x) + math.cos(ph * 0.8) * 0.25, 0)))
    base = Euler((math.radians(rng.uniform(25, 45)), 0, 0))
    # aim roughly at the centre line, sweeping
    tgt0 = Vector((rng.uniform(-8, 8), y + rng.uniform(-10, 30), 0))
    for f in range(F0, F1 + 1, 12):
        ph = f / 24 * 0.9 + i * 1.3
        tgt = tgt0 + Vector((math.sin(ph) * 9, math.cos(ph * 0.7) * 12, 0))
        d = (tgt - sp.location).normalized()
        sp.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        sp.keyframe_insert('rotation_euler', frame=f)

# ---------------------------------------------------------------- actors
ACT = new_coll('Actors')
FX = new_coll('FX')


def import_actor(name, root_name):
    objs = import_glb(name, ACT)
    root = bpy.data.objects.new(root_name, None)
    link(root, ACT)
    for o in objs:
        if o.parent is None:
            o.parent = root
    return root, {o.name: o for o in objs}


# chopper: nose +Y, tail -Y.  Game scale 1.22; bumped for readability on camera.
CH, ch_parts = import_actor('hero', 'GUNSHIP')
CH_S = 2.6
CH.scale = (CH_S,) * 3
rotor = ch_parts.get('rotor') or ch_parts['rotor_blades']
tailr = ch_parts['tailrotor']
for f in range(F0, F1 + 1, 2):
    key(rotor, f, rotation_euler=Euler((0, 0, f * 1.1)))
linear(rotor)
tail_piv = tailr.matrix_world.translation.copy()

# blimp boss: nose -Y in model space; rotate +90deg so it flies nose +X, broadside to camera
BL, bl_parts = import_actor('blimp', 'AIRSHIP')
BL_S = 1.25
BL.scale = (BL_S,) * 3
bl_mesh = bl_parts['blimp']
for n in ('blimp_rotor_port', 'blimp_rotor_starboard'):
    o = bl_parts[n]
    for f in range(F0, BOOM + 1, 2):
        key(o, f, rotation_euler=Euler((0, f * 0.9, 0)))
    linear(o)


def blimp_xf(f):
    """Airship pose before detonation: slow drift right, bob, growing list."""
    t = f / FPS
    x = -5.0 + t * 1.3
    z = 3.0 + math.sin(t * 1.5) * 0.45
    roll = math.radians(2.5) * math.sin(t * 1.1)
    pitch = 0.0
    if f > 30:
        pitch = -math.radians(min(1, (f - 30) / 50) * 4)    # nose sags as it takes damage
    if 76 <= f < BOOM:
        k = (f - 76) / 8
        x += math.sin(f * 2.7) * 0.25 * k
        z += math.cos(f * 3.1) * 0.2 * k
        roll += math.sin(f * 4.3) * math.radians(3) * k
    return Vector((x, 26.0, z)), Euler((roll, pitch, math.pi / 2))


for f in range(F0, BOOM + 1):
    loc, rot = blimp_xf(f)
    key(BL, f, location=loc, rotation_euler=rot)
for o in bl_parts.values():
    o.hide_render = False
    o.keyframe_insert('hide_render', frame=BOOM - 1)
    o.hide_render = True
    o.keyframe_insert('hide_render', frame=BOOM)


def hull_point(f, u, v):
    """Point on the airship envelope at frame f. u in [-1,1] along length, v angle."""
    loc, rot = blimp_xf(f)
    m = Matrix.Translation(loc) @ rot.to_matrix().to_4x4() @ Matrix.Scale(BL_S, 4)
    # envelope approx: centre (0,0,5.6) model space, half-length 5.2 along -Y nose
    lp = Vector((math.cos(v) * 2.0 * (1 - 0.55 * u * u), u * 5.0, 5.7 + math.sin(v) * 1.7 * (1 - 0.5 * u * u)))
    return m @ lp


# ---------------------------------------------------------------- chopper flight path
PATH = [  # frame, position
    (1, Vector((-4.5, -4.0, 8.0))),
    (24, Vector((-3.6, 2.0, 8.6))),
    (48, Vector((-2.4, 7.5, 9.0))),
    (72, Vector((-1.0, 11.0, 9.4))),
    (86, Vector((2.5, 12.0, 10.2))),     # breaks right as it blows
    (100, Vector((8.0, 8.0, 10.0))),
    (114, Vector((10.0, 1.0, 9.2))),
    (132, Vector((9.0, -8.0, 8.4))),
    (150, Vector((7.0, -18.0, 8.0))),
    (168, Vector((5.0, -28.0, 7.8))),
]


def catmull(f):
    pts = PATH
    for i in range(len(pts) - 1):
        if pts[i][0] <= f <= pts[i + 1][0]:
            break
    f0, p1 = pts[i]
    f1, p2 = pts[i + 1]
    p0 = pts[i - 1][1] if i > 0 else p1 + (p1 - p2)
    p3 = pts[i + 2][1] if i + 2 < len(pts) else p2 + (p2 - p1)
    t = (f - f0) / (f1 - f0)
    t2, t3 = t * t, t * t * t
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)


prev_yaw = None
for f in range(F0, F1 + 1):
    p = catmull(f)
    v = catmull(min(F1, f + 1)) - catmull(max(F0, f - 1))
    a = (catmull(min(F1, f + 2)) - 2 * p + catmull(max(F0, f - 2)))
    if f < 80:   # strafing: nose stays on the airship
        tgt = blimp_xf(f)[0] + Vector((0, 0, 1.5))
        d = tgt - p
    else:
        d = v
    yaw = math.atan2(-d.x, d.y)
    if prev_yaw is not None:
        while yaw - prev_yaw > math.pi:
            yaw -= math.tau
        while yaw - prev_yaw < -math.pi:
            yaw += math.tau
    prev_yaw = yaw
    speed = v.length
    side = Vector((math.cos(yaw), math.sin(yaw), 0))
    roll = max(-0.7, min(0.7, -a.dot(side) * 1.6 + (v.dot(side)) * 0.35))
    pitch = -min(0.35, speed * 0.25) + math.sin(f * 0.21) * 0.02
    key(CH, f, location=p + Vector((0, 0, math.sin(f * 0.17) * 0.08)),
        rotation_euler=Euler((pitch, roll, yaw), 'ZXY'))

# ---------------------------------------------------------------- tracers + hits
def chopper_nose(f):
    loc = catmull(f)
    return loc + Vector((0, 0, 0.35 * CH_S))


hit_frames = []
tr_me = bpy.data.meshes.new('tracer')
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=6, radius=0.5)
bmesh.ops.scale(bm, vec=(0.12, 1.8, 0.12), verts=bm.verts)
bm.to_mesh(tr_me); bm.free()
tr_me.materials.append(TRACER)
spark_me = None
FIRE_FRAMES = [f for f in range(8, 80, 3)]
for n, f in enumerate(FIRE_FRAMES):
    side = 1 if n % 2 else -1
    tr = link(bpy.data.objects.new(f'tracer_{n:02d}', tr_me), FX)
    u, v = rng.uniform(-0.75, 0.75), rng.uniform(-1.2, 1.2)
    impact_f = f + 4
    hit = hull_point(impact_f, u, v)
    o0 = chopper_nose(f) + Vector((side * 0.35, 0, -0.1))
    for ff in (f - 1, f, f + 1, f + 2, f + 3, impact_f, impact_f + 1):
        k = max(0, min(1, (ff - f) / (impact_f - f)))
        p = o0.lerp(hit, k)
        d = (hit - o0).normalized()
        q = d.to_track_quat('Y', 'Z').to_euler()
        vis = 1.0 if f <= ff < impact_f else 0.0
        key(tr, ff, location=p, rotation_euler=q, scale=(vis, vis, vis))
    linear(tr)
    hit_frames.append((impact_f, u, v, hit))
    # impact spark, parented in world space (airship moves slowly; fine for 3 frames)
    sp = ico(f'spark_{n:02d}', 1.0, 1, FX)
    sp.data.materials.append(SPARK)
    for ff, s in ((impact_f - 1, 0), (impact_f, 0.55), (impact_f + 1, 0.8), (impact_f + 3, 0.0)):
        key(sp, ff, location=hit, scale=(s, s, s))

# ---------------------------------------------------------------- fire / smoke puff factory
def puff(name, kind, start, life, loc0, loc1, r0, r1, heat0=1.0, heat1=0.0, op0=1.0, op1=0.0,
         shade=0.35, sub=3, parent=None):
    o = ico(name, 1.0, sub, FX)
    o.data.materials.append(FIRE if kind == 'fire' else SMOKE)
    disp = o.modifiers.new('lumpy', 'DISPLACE')
    tex = bpy.data.textures.new(name + '_tx', 'CLOUDS')
    tex.noise_scale = 0.55
    disp.texture = tex
    disp.strength = 0.8
    disp.texture_coords = 'OBJECT'
    o.rotation_euler = (rng.uniform(0, 6), rng.uniform(0, 6), rng.uniform(0, 6))
    if parent:
        o.parent = parent
    key(o, start - 1, scale=(0, 0, 0))
    o.color = (heat0, shade, op0, 1)
    o.keyframe_insert('color', frame=start - 1)
    steps = 6
    for i in range(steps + 1):
        k = i / steps
        f = start + round(life * k)
        e = ease_out(k)
        r = r0 + (r1 - r0) * e
        key(o, f, location=loc0.lerp(loc1, e), scale=(r, r, r))
        o.color = (heat0 + (heat1 - heat0) * min(1, k * 1.6), shade, op0 + (op1 - op0) * (k ** 1.5), 1)
        o.keyframe_insert('color', frame=f)
    key(o, start + life + 1, scale=(0, 0, 0))
    return o


# damage pops on the hull before the big one
DAMAGE = [(30, 0.55, 0.6), (44, -0.45, 1.0), (58, 0.1, -0.5), (68, 0.7, 0.2), (76, -0.2, 0.9)]
for n, (f, u, v) in enumerate(DAMAGE):
    hp = hull_point(f, u, v)
    puff(f'dmg_flash_{n}', 'fire', f, 7, hp, hp + Vector((0, -0.4, 0.4)), 0.3, 2.0, 1.0, 0.3, 1.0, 0.0)
    # smoke that streams off the wound until detonation
    for j, ff in enumerate(range(f + 3, min(BOOM + 10, F1), 4)):
        p = hull_point(ff, u, v)
        puff(f'dmg_smoke_{n}_{j:02d}', 'smoke', ff, 22, p, p + Vector((-1.2, 0.5, 2.8)),
             0.4, 1.6 + 0.3 * rng.random(), op0=0.9, op1=0.0, shade=0.22)
    # small persistent flame on the wound
    fl_o = ico(f'dmg_fire_{n}', 1.0, 2, FX)
    fl_o.data.materials.append(FIRE)
    for ff in range(f + 2, BOOM, 2):
        s = 0.55 + 0.25 * math.sin(ff * 1.9 + n)
        key(fl_o, ff, location=hull_point(ff, u, v), scale=(s, s * 1.3, s))
        fl_o.color = (0.75 + 0.2 * math.sin(ff * 2.3), 0.3, 0.95, 1)
        fl_o.keyframe_insert('color', frame=ff)
    key(fl_o, BOOM, scale=(0, 0, 0))

# ---------------------------------------------------------------- breakup: split envelope in two
def half(name, keep_front):
    """Copy the airship hierarchy, bisect the envelope mesh at the waist."""
    me = bl_mesh.data.copy()
    bm = bmesh.new()
    bm.from_mesh(me)
    # cut plane through waist, slightly skewed for a jagged break (model space)
    co = Vector((0, 0.3, 5.0))
    no = Vector((0.15, 1.0, 0.25)).normalized()
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    res = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no,
                                 clear_inner=not keep_front, clear_outer=keep_front)
    cut = [e for e in res['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
    try:
        bmesh.ops.holes_fill(bm, edges=cut, sides=0)
    except Exception:
        pass
    # ragged edge: jitter verts near the cut
    for v in bm.verts:
        d = (v.co - co).dot(no)
        if abs(d) < 0.6:
            v.co += Vector((rng.uniform(-.25, .25), rng.uniform(-.35, .35), rng.uniform(-.25, .25)))
    bm.to_mesh(me)
    bm.free()
    o = link(bpy.data.objects.new(name, me), ACT)
    o.scale = (BL_S,) * 3
    return o


FRONT = half('airship_front', keep_front=False)   # nose is -Y (bisect 'inner' side)
REAR = half('airship_rear', keep_front=True)
# figure out which piece actually holds the nose, for motion choices
def piece_center(o):
    vs = o.data.vertices
    return sum((v.co for v in vs), Vector()) / max(1, len(vs))


if piece_center(FRONT).y > piece_center(REAR).y:
    FRONT, REAR = REAR, FRONT
FRONT.name, REAR.name = 'airship_nose', 'airship_tail'

g = 4.2  # slow-motion gravity, it is a gas bag after all
loc_b, rot_b = blimp_xf(BOOM)
mw = Matrix.Translation(loc_b) @ rot_b.to_matrix().to_4x4()
FLOOR_Z = 0.0
IMPACT = {}
for o, push, spin in ((FRONT, Vector((3.0, -1.0, 2.0)), (0.0, -0.9, 0.25)),
                      (REAR, Vector((-2.4, 1.2, 1.4)), (0.5, 0.75, -0.3))):
    pc = mw @ (piece_center(o) * BL_S)
    off = (pc - loc_b)
    o.hide_render = True
    o.keyframe_insert('hide_render', frame=BOOM - 1)
    o.hide_render = False
    o.keyframe_insert('hide_render', frame=BOOM)
    landed = None
    for f in range(BOOM, F1 + 1):
        t = (f - BOOM) / FPS
        if landed is None:
            dz = push.z * t - 0.5 * g * t * t
            c = pc + Vector((push.x * t, push.y * t, dz))
            ang = (spin[0] * t, spin[1] * t, spin[2] * t)
            # piece bottom ~ 2.2 below its centre once tipped
            if c.z < FLOOR_Z + 2.3 and f > BOOM + 10:
                landed = (f, c.copy(), ang)
                IMPACT[o.name] = (f, c.copy())
        else:
            lf, c, ang = landed
            c = c.copy()
        R3 = Euler(ang).to_matrix()
        # rotate about the piece centre: origin = c - R*off
        rot = (R3 @ rot_b.to_matrix())
        org = c - R3 @ off
        key(o, f, location=org, rotation_euler=rot.to_euler())
    o.data.materials[0] = bl_mesh.data.materials[0]

# rotors / gondola bits fly off as debris
for n in ('blimp_rotor_port', 'blimp_rotor_starboard'):
    src = bl_parts[n]
    o = link(bpy.data.objects.new(n + '_debris', src.data), ACT)
    o.scale = (BL_S,) * 3
    p0 = (BL.matrix_world if False else mw) @ (src.matrix_local.translation * BL_S)
    vel = Vector((rng.uniform(-4, 4), rng.uniform(-6, -2), rng.uniform(4, 7)))
    o.hide_render = True; o.keyframe_insert('hide_render', frame=BOOM - 1)
    o.hide_render = False; o.keyframe_insert('hide_render', frame=BOOM)
    for f in range(BOOM, F1 + 1, 2):
        t = (f - BOOM) / FPS
        p = p0 + vel * t + Vector((0, 0, -0.5 * 9.8 * t * t))
        p.z = max(0.6, p.z)
        key(o, f, location=p, rotation_euler=Euler((t * 7, t * 5, t * 3)))

# shrapnel
DEB_MAT = bpy.data.materials.new('scrap_metal')
DEB_MAT.use_nodes = True
pb = DEB_MAT.node_tree.nodes['Principled BSDF']
pb.inputs['Base Color'].default_value = (0.25, 0.12, 0.06, 1)
pb.inputs['Metallic'].default_value = 0.8
pb.inputs['Roughness'].default_value = 0.45
CLOTH = bl_mesh.data.materials[0]
for i in range(46):
    me = bpy.data.meshes.new(f'shard_{i}')
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * rng.uniform(0.3, 1.4), v.co.y * rng.uniform(0.05, 0.4), v.co.z * rng.uniform(0.3, 1.2)))
    bm.to_mesh(me); bm.free()
    me.materials.append(DEB_MAT if i % 3 else CLOTH)
    o = link(bpy.data.objects.new(f'shard_{i:02d}', me), FX)
    s = rng.uniform(0.25, 0.75)
    o.scale = (s, s, s)
    dirv = Vector((rng.gauss(0, 1), rng.gauss(0, 0.6), abs(rng.gauss(0.6, 0.6)))).normalized()
    vel = dirv * rng.uniform(7, 15)
    spin = Vector((rng.uniform(-9, 9), rng.uniform(-9, 9), rng.uniform(-9, 9)))
    p0 = loc_b + Vector((0, 0, 5.6 * BL_S)) + dirv * rng.uniform(0.5, 2.5)
    key(o, BOOM - 1, location=p0, scale=(0, 0, 0))
    o.scale = (s, s, s)
    rest = None
    for f in range(BOOM, F1 + 1, 2):
        t = (f - BOOM) / FPS
        if rest:
            p, r = rest
        else:
            p = p0 + vel * t + Vector((0, 0, -0.5 * 9.8 * t * t))
            r = Euler(tuple(spin * t))
            if p.z < 0.15:
                p.z = 0.15
                rest = (p.copy(), r)
        key(o, f, location=p, rotation_euler=r, scale=(s, s, s))

# ---------------------------------------------------------------- the big one
cz = loc_b + Vector((0, 0, 5.6 * BL_S))
# white-hot core flash
puff('boom_core', 'fire', BOOM, 6, cz, cz, 0.5, 5.5, 1.0, 0.6, 1.0, 0.0, sub=3)
offs = [Vector((0, 0, 0)), Vector((-4.5, 0.5, 0.6)), Vector((4.5, -0.6, 0.2)), Vector((-1.5, -1.2, 2.4)),
        Vector((2.2, 1.4, -1.8)), Vector((-6.5, 0.3, -0.8)), Vector((6.0, 0.8, 1.2)), Vector((0.5, 0.6, -2.4))]
for i, o_ in enumerate(offs):
    st = BOOM + [0, 1, 2, 2, 3, 4, 5, 6][i]
    r1 = rng.uniform(3.2, 5.0)
    puff(f'fireball_{i}', 'fire', st, 26, cz + o_ * 0.4, cz + o_ + Vector((0, 0, 1.6)), 0.4, r1,
         1.0, 0.05, 1.0, 0.95, sub=4)
    # each fireball rolls over into a sooty plume that keeps climbing
    puff(f'plume_{i}', 'smoke', st + 14, F1 - st - 14, cz + o_ + Vector((0, 0, 1.4)),
         cz + o_ * 1.4 + Vector((rng.uniform(-1, 1), 2.5, 9 + rng.uniform(0, 4))), r1 * 0.8, r1 * 1.8,
         op0=0.95, op1=0.55, shade=0.09, sub=4)

# burning trails off the two halves as they fall
for o in (FRONT, REAR):
    end = IMPACT.get(o.name, (F1, None))[0]
    for j, f in enumerate(range(BOOM + 4, min(end + 4, F1), 3)):
        o_loc = o.animation_data.action and None
        S.frame_set(f)
        p = o.matrix_world @ (piece_center(o))
        puff(f'{o.name}_trail_fire_{j:02d}', 'fire', f, 9, p, p + Vector((0, 0, 0.8)), 1.0, 2.4, 0.9, 0.2, 0.95, 0.0)
        puff(f'{o.name}_trail_smoke_{j:02d}', 'smoke', f + 3, 34, p, p + Vector((rng.uniform(-1, 1), 1.5, 4.5)),
             1.2, 3.4, op0=0.85, op1=0.0, shade=0.12)
    S.frame_set(F0)

# ground impacts
for name, (f, c) in IMPACT.items():
    g0 = Vector((c.x, c.y, 0.6))
    puff(name + '_impact_fire', 'fire', f, 18, g0, g0 + Vector((0, 0, 2.5)), 0.8, 4.0, 0.9, 0.05, 1.0, 0.0)
    for k in range(6):
        a = k / 6 * math.tau
        d = Vector((math.cos(a), math.sin(a), 0))
        puff(f'{name}_dust_{k}', 'smoke', f + 1, F1 - f - 1, g0 + d * 1.0, g0 + d * 9 + Vector((0, 0, 1.5)),
             0.8, 3.6, op0=0.5, op1=0.0, shade=0.4)

# explosion lights
def flash(name, f, loc, peak, decay, rgb=(1.0, 0.55, 0.2)):
    L = light(name, 'POINT', loc, 0, rgb, shadow_soft_size=3.0)
    L.data.keyframe_insert('energy', frame=f - 1)
    for i, (df, k) in enumerate([(0, 1.0), (2, 0.85), (5, 0.55), (10, 0.3), (decay, 0.06), (decay + 12, 0.0)]):
        L.data.energy = peak * k * (1 + 0.15 * math.sin(i * 2.1))
        L.data.keyframe_insert('energy', frame=f + df)
    return L


flash('boom_light', BOOM, cz, 2.5e6, 30)
for i, (f, u, v) in enumerate(DAMAGE):
    flash(f'dmg_light_{i}', f, hull_point(f, u, v), 1.2e5, 8)
for name, (f, c) in IMPACT.items():
    flash(name + '_impact_light', f, Vector((c.x, c.y, 2.0)), 6e5, 20)
# muzzle light on the chopper
ml = light('muzzle_light', 'POINT', (0, 0, 0), 0, (1.0, 0.7, 0.3), shadow_soft_size=0.4)
for f in range(F0, F1 + 1):
    on = f in FIRE_FRAMES or (f - 1) in FIRE_FRAMES
    ml.location = chopper_nose(f) + Vector((0, 0, -0.2))
    ml.keyframe_insert('location', frame=f)
    ml.data.energy = 9000 if on else 0
    ml.data.keyframe_insert('energy', frame=f)

# crowd reacts: bob, jumping on the detonation
for o, ph in CROWD:
    for f in range(F0, F1 + 1, 3):
        amp = 0.12 if f < BOOM + 3 else 0.55 * max(0.4, 1 - (f - BOOM) / 120)
        spd = 0.35 if f < BOOM else 0.6
        z = abs(math.sin(f * spd + ph * math.pi / 2)) * amp
        key(o, f, location=Vector((0, 0, z)))

# ---------------------------------------------------------------- camera
cam_d = bpy.data.cameras.new('broadcast_cam')
cam_d.lens = 32
cam_d.sensor_width = 36
cam = link(bpy.data.objects.new('broadcast_cam', cam_d), SET)
S.camera = cam
CAM_OFF = Vector((1.4, -6.4, 1.9))


def chase(f):
    # camera trails the gunship until just before detonation, then drifts to a stop
    fc = min(f, BOOM - 6)
    p = catmull(fc) + CAM_OFF
    if f > fc:
        v = (catmull(fc) - catmull(fc - 1))
        t = f - fc
        # coast to a stop, then a slow pull-back to reveal the wreck
        p = p + v * 6 * (1 - math.exp(-t / 8)) + Vector((0.05, -0.2, 0.06)) * max(0, t - 10)
    return p
shake = random.Random(3)


def lerp_path(f):
    p = chase(f)
    ch = catmull(min(f, BOOM))
    bl = blimp_xf(min(f, BOOM))[0] + Vector((0, 0, 5.6 * BL_S))
    if f <= BOOM:
        tgt = ch.lerp(bl, 0.55)
    else:
        k = min(1, (f - BOOM) / 14)
        k = k * k * (3 - 2 * k)
        tgt = ch.lerp(bl, 0.55).lerp(bl, k)
        fall = max(0, (f - BOOM - 16) / (F1 - BOOM - 16))
        tgt = tgt + Vector((0, 0, -6.5 * (fall ** 1.2)))
    return p, tgt


for f in range(F0, F1 + 1):
    p, tgt = lerp_path(f)
    amp = 0.0
    if f >= BOOM:
        amp += 0.9 * math.exp(-(f - BOOM) / 7)
    for name, (fi, c) in IMPACT.items():
        if f >= fi:
            amp += 0.35 * math.exp(-(f - fi) / 6)
    jit = Vector((shake.gauss(0, 1), shake.gauss(0, 1), shake.gauss(0, 1))) * amp * 0.35
    q = (tgt + jit * 3 - p).to_track_quat('-Z', 'Y').to_euler()
    q.y += shake.gauss(0, 1) * amp * 0.02
    key(cam, f, location=p + jit * 0.3, rotation_euler=q)

# ---------------------------------------------------------------- housekeeping
lc = bpy.context.view_layer.layer_collection.children['_sources']
lc.exclude = True
S.frame_set(F0)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=OUT + 'goblin_gunship_previs.blend', compress=True)
print('BUILT', len(bpy.data.objects), 'objects; impacts', {k: v[0] for k, v in IMPACT.items()})
