"""
Goblin Gunship — Tripo GLB cleanup for the game, headless Blender (bpy 5.x).

    python3 tripo_clean.py IN.glb OUT.glb --slot hero
    blender -b -P tripo_clean.py -- IN.glb OUT.glb --slot hero   (same thing in desktop Blender)

What it does, in order:
  1. Imports the GLB into an empty scene and joins every mesh into one object.
  2. Cleans geometry: merges duplicate vertices, deletes loose verts/edges,
     recalculates normals outward, removes zero-area faces.
  3. Decimates to the slot's triangle budget (Tripo output is usually 50k-500k tris).
  4. Turns the model so its front faces the game's direction of travel (--yaw).
  5. Puts the origin at the bottom centre and scales the longest side to the slot size.
  6. Optionally splits the top slice off into a separate node named "rotor"
     (the game spins any node with that name).
  7. Shrinks every texture to --tex pixels and exports a single GLB (JPEG/PNG images).
  8. Writes OUT.json next to the GLB with before/after stats.

The game also fits each GLB to its proxy's bounding box at load time, so --size is a
sanity default, not a requirement. Collision never uses the mesh.
"""
import bpy, bmesh, sys, os, json, math, argparse
from mathutils import Vector, Matrix

# Triangle budgets and longest-side sizes (game units) per ASSETS slot.
SLOTS = {
    'hero':      dict(tris=7000, size=4.6, rotor=0.14),
    'chopper_rival_a': dict(tris=7000, size=4.6, rotor=0.14),
    'chopper_rival_b': dict(tris=7000, size=4.6, rotor=0.14),
    'env_helipad': dict(tris=2500, size=8),
    'env_hangar': dict(tris=3000, size=10),
    'dart':      dict(tris=1800, size=2.0),
    'buggy':     dict(tris=2500, size=2.6),
    'railcart':  dict(tris=3000, size=3.2),
    'popper':    dict(tris=2500, size=2.4),
    'wasp':      dict(tris=2500, size=2.2, rotor=0.12),
    'kamikaze':  dict(tris=2000, size=1.7),
    'turret':    dict(tris=3000, size=2.6),
    'tank':      dict(tris=3500, size=2.8),
    'mortar':    dict(tris=2500, size=2.6),
    'barge':     dict(tris=5000, size=4.5),
    'boiler':    dict(tris=4000, size=7.2),
    'vat':       dict(tris=4000, size=7.2),
    'ironblock': dict(tris=2000, size=7.4),
    'hazblock':  dict(tris=2500, size=7.0),
    'pillar':    dict(tris=3000, size=7.2),
    'lockgate':  dict(tris=3000, size=7.3),
    'walker':    dict(tris=12000, size=11.0),
    'treads':    dict(tris=12000, size=11.0),
    'blimp':     dict(tris=12000, size=12.0, keep=['blimp_rotor_port', 'blimp_rotor_starboard']),
    'env_bleacher': dict(tris=1500, size=8),
    'env_jumbotron': dict(tris=4000, size=6),
    'env_crusher_press': dict(tris=4000, size=4, keep=['ram']),
    'env_flame_jet': dict(tris=1500, size=2.5),
    'env_barrel_hazard': dict(tris=1200, size=1.6),
    'env_copper_tank': dict(tris=2500, size=8),
    'env_copper_chimney': dict(tris=2500, size=10),
    'env_copper_shed': dict(tris=3000, size=7),
    'env_copper_gantry': dict(tris=3000, size=9),
    'env_moss_hut': dict(tris=3000, size=7),
    'env_moss_waterwheel': dict(tris=3000, size=7),
    'env_moss_dock': dict(tris=2000, size=6),
    'env_slag_pourtower': dict(tris=3500, size=12),
    'env_slag_spire': dict(tris=2500, size=11),
    'env_scrap_heap': dict(tris=2500, size=6),
    'env_crates': dict(tris=1500, size=4),
    'env_show_camera': dict(tris=3000, size=8),
    'env_show_spotlight': dict(tris=3000, size=10),
    'env_show_billboard': dict(tris=2000, size=8),
    'power':     dict(tris=1200, size=1.6),
    'shield':    dict(tris=1200, size=1.7),
    'repair':    dict(tris=1200, size=1.4),
    'bomb':      dict(tris=1200, size=1.4),
    'env_pipe_run': dict(tris=2000, size=8),
    'env_pipe_corner': dict(tris=1500, size=3),
    'env_vent_stack': dict(tris=1500, size=3),
    'env_cable_spool': dict(tris=1500, size=2.5),
    'env_lamp_post': dict(tris=1200, size=3),
    'env_flag_banner': dict(tris=1000, size=4),
    'env_manhole_steam': dict(tris=800, size=2),
    'env_rail_track': dict(tris=1200, size=8),
    'env_floor_hatch': dict(tris=800, size=3),
    'env_cargo_pallet': dict(tris=1500, size=2.5),
    'env_puddle_slag': dict(tris=800, size=3),
    'env_stepped_terrace': dict(tris=2500, size=8),
    'env_scaffold_tower': dict(tris=3000, size=8),
    'env_catwalk_bridge': dict(tris=4000, size=30),
    'env_conveyor': dict(tris=2000, size=8),
    'env_spike_roller': dict(tris=2000, size=3),
    'env_cage_gate': dict(tris=2500, size=6),
    'env_light_truss': dict(tris=3000, size=9),
    'env_host_podium': dict(tris=2000, size=3),
    'env_launch_ramp': dict(tris=2500, size=8),
    'env_landing_strip': dict(tris=2000, size=10),
    'env_cloud_gate': dict(tris=3000, size=9),
    'sky_floating_island': dict(tris=4000, size=10),
    'sky_balloon_buoy': dict(tris=2000, size=5),
    'sky_rock_spire': dict(tris=2500, size=10),
    'sky_mooring_mast': dict(tris=2500, size=9),
    'sky_wreck_drifter': dict(tris=3000, size=7),
}

def args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    p = argparse.ArgumentParser()
    p.add_argument('src'); p.add_argument('dst')
    p.add_argument('--slot', required=True, choices=sorted(SLOTS))
    p.add_argument('--tris', type=int, help='override triangle budget')
    p.add_argument('--size', type=float, help='override longest side (game units)')
    p.add_argument('--tex', type=int, default=512, help='max texture size in px (default 512)')
    p.add_argument('--yaw', type=float, default=180.0,
                   help='degrees to turn about vertical so the nose faces travel (Tripo faces +Z glTF; default 180)')
    p.add_argument('--rotor', type=float, help='split off the top N fraction of height as node "rotor" (0 = off)')
    p.add_argument('--merge', type=float, default=1e-4, help='merge-by-distance as a fraction of model size')
    return p.parse_args(argv)

def tri_count(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)

def main():
    a = args(); cfg = dict(SLOTS[a.slot])
    if a.tris: cfg['tris'] = a.tris
    if a.size: cfg['size'] = a.size
    if a.rotor is not None: cfg['rotor'] = a.rotor
    stats = dict(slot=a.slot, src=os.path.basename(a.src))

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=a.src)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    if not meshes: raise SystemExit('no mesh in ' + a.src)

    # 0. parts to keep as separate nodes (e.g. propellers): tag their vertices before the join
    keep = [k for k in cfg.get('keep', []) if any(o.name.startswith(k) for o in meshes)]
    for o in meshes:
        for k in keep:
            if o.name.startswith(k):
                vg = o.vertex_groups.new(name='keep_' + k); vg.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')

    # 1. bake parent transforms, then join into one mesh
    for o in bpy.context.scene.objects: o.select_set(False)
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(meshes) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active; ob.name = a.slot
    for o in list(bpy.context.scene.objects):
        if o is not ob: bpy.data.objects.remove(o, do_unlink=True)
    stats['tris_in'] = tri_count(ob)
    stats['verts_in'] = len(ob.data.vertices)

    # 2. geometry cleanup
    dims = max(ob.dimensions) or 1.0
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=a.merge * dims)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=a.merge * dims * .1)
    loose = [v for v in bm.verts if not v.link_faces]
    if loose: bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data); bm.free()

    # 3. decimate to budget
    tris = tri_count(ob)
    if tris > cfg['tris']:
        m = ob.modifiers.new('decimate', 'DECIMATE'); m.decimate_type = 'COLLAPSE'
        m.ratio = cfg['tris'] / tris; m.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=m.name)
    tr = ob.modifiers.new('tri', 'TRIANGULATE'); bpy.ops.object.modifier_apply(modifier=tr.name)
    for p in ob.data.polygons: p.use_smooth = True

    # 4. orientation (game travel = Blender +Y after export)
    ob.rotation_mode = 'XYZ'  # the glTF importer leaves objects in QUATERNION mode, where Euler edits are ignored
    ob.rotation_euler = (0, 0, math.radians(a.yaw))
    bpy.ops.object.transform_apply(rotation=True)

    # 5. origin bottom-centre, scale longest side
    bb = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    mn = Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb)))
    mx = Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
    ob.data.transform(Matrix.Translation(-Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))))
    s = cfg['size'] / max(mx - mn)
    ob.data.transform(Matrix.Scale(s, 4))
    ob.location = (0, 0, 0)

    # 6a. split the kept parts back out, origin at their own centre, parented to the body
    parts = [ob.name]
    for k in keep:
        gi = ob.vertex_groups.get('keep_' + k)
        if gi is None: continue
        bpy.context.view_layer.objects.active = ob
        for o in bpy.context.scene.objects: o.select_set(o is ob)
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
        sel = 0
        for p in ob.data.polygons:
            p.select = all(any(g.group == gi.index and g.weight > .5 for g in ob.data.vertices[i].groups) for i in p.vertices)
            sel += p.select
        if not sel: continue
        before = set(bpy.context.scene.objects)
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
        part = [o for o in bpy.context.scene.objects if o not in before][0]; part.name = k
        for o in bpy.context.scene.objects: o.select_set(o is part)
        bpy.context.view_layer.objects.active = part
        bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY', center='BOUNDS')
        part.parent = ob; part.matrix_parent_inverse = ob.matrix_world.inverted()
        parts.append(k); stats[k + '_tris'] = tri_count(part)
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.scene.objects: o.select_set(o is ob)

    # 6. optional rotor split (top slice of the model)
    if cfg.get('rotor'):
        h = max(v.co.z for v in ob.data.vertices)
        cut = h * (1 - cfg['rotor'])
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT')
        bpy.ops.object.mode_set(mode='OBJECT')
        n = 0
        for p in ob.data.polygons:
            p.select = min(ob.data.vertices[i].co.z for i in p.vertices) >= cut
            n += p.select
        if n:
            bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED')
            bpy.ops.object.mode_set(mode='OBJECT')
            rot = [o for o in bpy.context.scene.objects if o is not ob][0]; rot.name = 'rotor'
            bpy.context.view_layer.objects.active = rot
            for o in bpy.context.scene.objects: o.select_set(o is rot)
            bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY', center='BOUNDS')
            rot.parent = ob; rot.matrix_parent_inverse = ob.matrix_world.inverted()
            parts.append('rotor'); stats['rotor_tris'] = tri_count(rot)

    # 7. textures
    for img in bpy.data.images:
        if img.size[0] > a.tex or img.size[1] > a.tex:
            k = a.tex / max(img.size); img.scale(max(1, int(img.size[0] * k)), max(1, int(img.size[1] * k)))
    stats['textures'] = [[i.name, list(i.size)] for i in bpy.data.images if i.size[0]]
    for o in bpy.context.scene.objects: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=a.dst, export_format='GLB', use_selection=True,
                              export_apply=True, export_yup=True, export_image_format='AUTO',
                              export_draco_mesh_compression_enable=False, export_animations=False)
    stats.update(tris_out=sum(tri_count(o) for o in bpy.context.scene.objects if o.type == 'MESH'),
                 nodes=parts, size_units=cfg['size'], bytes=os.path.getsize(a.dst))
    json.dump(stats, open(os.path.splitext(a.dst)[0] + '.json', 'w'), indent=1)
    print(json.dumps(stats))

if __name__ == '__main__':
    main()
