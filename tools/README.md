# Goblin Gunship — Tripo → Blender → game

Requires Blender 4.2+ (tested headless with bpy 5.3). Either run with desktop Blender:
    blender -b -P tripo_clean.py -- raw/hero.glb out/hero.glb --slot hero
or with the pip package (`pip install bpy`):
    python3 tripo_clean.py raw/hero.glb out/hero.glb --slot hero

Whole folder (files named after slots: hero.glb, wasp.glb, boiler.glb …):
    python3 tripo_batch.py raw/ <game>/art/models/
This writes cleaned GLBs plus models.json; the game loads them at startup, the preloader
waits for them, and any missing or failed model keeps its proxy.

Pipeline: join meshes → merge duplicates, drop loose geometry, fix normals → decimate to the
slot's triangle budget → turn nose to travel direction (--yaw, default 180 for Tripo's +Z front)
→ origin at bottom centre, scale to slot size → split top slice into node "rotor" for hero/wasp
(the game spins it) → textures to 512 px → GLB + stats JSON.

Overrides per file: raw/overrides.json, e.g. {"hero": {"yaw": 90, "rotor": 0.12, "tris": 6000}}
Slots: hero wasp kamikaze turret tank mortar barge boiler vat ironblock hazblock pillar lockgate
       walker treads blimp power shield repair bomb
