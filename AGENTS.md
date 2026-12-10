# Goblin Gunship: Steam & Scrap — working agreement

Two agents share this repo:

- **Claude** builds the game: `index.html`, `tools/`, `art/models/`, everything under `art/` except `art/raw/`.
- **Codex** makes 3D art with the Tripo AI API: writes only `art/raw/` and the status fields in `art/requests.json`.

Joshua (owner) approves credit spend and merges.

## Codex: what to do

1. Read `art/requests.json`. Work items with `"status": "todo"`, lowest `priority` first.
2. **First batch only: `boiler`, `wasp`, `walker` (priority 1). Then stop and open a PR** so Claude can check scale, facing and style in-game before more credits are spent.
3. For each item:
   - `mode: image_to_model` → upload the file in `concept` and generate from it. The `prompt` describes what it should look like; use it to judge the result.
     For `concept.pickups.png`, crop out the single item named in the prompt first (left, middle or right).
   - `mode: text_to_model` → generate from `prompt` (append: "chunky stylized toy proportions, hand-painted steampunk, single object, no base, no ground").
   - Request textured output. Prefer a hand-painted / non-PBR look if the API offers it.
   - Set the face limit to `raw_face_limit` if the API supports it. (Claude decimates further to `game_triangles`.)
   - Download the **GLB** and save it as `art/raw/<slot>.glb` — exactly the slot name.
4. Update the item in `art/requests.json`: `status` → `generated` (or `failed`), `tripo_task_id`, `credits` spent. Don't touch other fields.
5. Add one line per model to `art/raw/NOTES.md`: slot, task id, credits, which way the nose/front points if it isn't obvious, anything wrong.
6. Commit on a branch `codex/art-<batch>` and open a PR titled `art: <slots>`.

## Rules

- **Never commit the Tripo API key.** Read it from the `TRIPO_API_KEY` environment variable. `.env` is git-ignored.
- **Don't edit** `index.html`, `tools/`, `art/models/`, `art/p2/`, the art-pack PNGs/JSON, or `art/source/`.
- Don't rename or invent slots. The game only loads the slot names in `requests.json`.
- One object per model: no ground plane, no base disc, no background, no extra props.
- **Front** of every model = the side that faces the player / direction of travel (windscreen, gun barrel, face, fire door). Tripo usually puts the front toward +Z; if a result faces another way, say so in NOTES.md — don't fix it.
- Keep each raw GLB under **40 MB** (GitHub limit is 100 MB). If bigger, regenerate with a lower face limit or texture size.
- **Credit cap:** max 2 attempts per slot without asking. If both attempts are bad, set `status: failed` with a reason and move on.
- If Claude sets an item to `redo`, read its `feedback`, regenerate, and set it back to `generated`.

## What makes a good result (check before committing)

- Reads clearly from **straight above and slightly tilted** — the game camera is top-down at ~24°. Top silhouette matters most.
- Chunky, toy-like, few thin parts (thin rails, ropes and antennas vanish at game resolution).
- Matches the concept's colours: copper, brass, verdigris teal, rust, cream.
- No holes, no floating fragments, no text/logos.

## Claude: what happens next

Claude runs `python3 tools/tripo_batch.py art/raw art/models` (Blender: cleanup, decimate to
`game_triangles`, turn the nose forward, scale to `game_size_units`, origin at bottom centre, rotor split for flyers),
checks every model in the game, packs it for hosting, updates `art/models/models.json`, and marks the request `in_game` —
or `redo` with feedback.

## Repo map

```
index.html              the game (single file)
art/requests.json       art work queue (Codex reads, both update status)
art/raw/                Codex output: raw Tripo GLBs + NOTES.md
art/models/             Claude output: cleaned GLBs + models.json the game loads
art/source/             hand-made sources (Scrap Hopper .blend) — do not edit
art/p2/, art/*.png      2D UI/comic art — do not edit
concepts/               concept images for image_to_model
tools/                  Blender cleanup pipeline (tripo_clean.py, tripo_batch.py)
```

## Environment art (priority 5, after enemies)

`category: "environment"` requests are background set dressing placed beside the track, one kit per biome
(Copperworks, Mosswater Locks, Slag Spire) plus shared and game-show props. Same rules as above. The billboard panel must
stay blank; the game puts show art on it.

`art/requests.json → textures` lists 2D seamless floor/edge tiles. These are not Tripo jobs: 512×512 PNG, seamless,
straight top-down, flat light, no text, saved to `art/textures/<name>.png`. Make them with an image generator if you have one;
otherwise leave them for Joshua.
