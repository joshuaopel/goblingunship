"""
Clean a whole folder of raw Tripo GLBs and write the game's model list.

    python3 tripo_batch.py RAW_DIR OUT_DIR           (OUT_DIR = the game's art/models)

Name each raw file after its slot, e.g. hero.glb, wasp.glb, boiler.glb, walker.glb.
Optional per-file overrides go in RAW_DIR/overrides.json, e.g.
    {"hero": {"yaw": 90, "rotor": 0.12}, "blimp": {"tris": 9000}}
Writes OUT_DIR/<slot>.glb, OUT_DIR/<slot>.json (stats) and OUT_DIR/models.json,
which the game reads at startup to swap proxies for these models.
"""
import sys, os, json, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from tripo_clean import SLOTS

raw, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
ov = {}
if os.path.exists(os.path.join(raw, 'overrides.json')):
    ov = json.load(open(os.path.join(raw, 'overrides.json')))
listing = {'slots': {}}
mp = os.path.join(out, 'models.json')
if os.path.exists(mp):
    listing = json.load(open(mp))
for f in sorted(os.listdir(raw)):
    slot, ext = os.path.splitext(f)
    if ext.lower() != '.glb': continue
    if slot not in SLOTS:
        print('skip (not a slot name):', f); continue
    cmd = [sys.executable, os.path.join(HERE, 'tripo_clean.py'), os.path.join(raw, f), os.path.join(out, slot + '.glb'), '--slot', slot]
    for k, v in ov.get(slot, {}).items():
        cmd += ['--' + k, str(v)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        print('FAILED', f, r.stderr[-400:]); continue
    print(r.stdout.strip().splitlines()[-1])
    listing['slots'][slot] = slot + '.glb'
json.dump(listing, open(mp, 'w'), indent=1)
print('models.json:', listing)
