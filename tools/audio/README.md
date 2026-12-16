# Audio pipeline (ElevenLabs)

All voice, music and SFX were generated with ElevenLabs on flow `iOieSs7dKNojn8W2FjTv` ("Goblin Gunship — VO, SFX, Music").

1. `vo_script.py` writes the script (`audio/vo_lines.csv`) and voice briefs (`audio/voices.csv`).
2. `batches.py` groups lines per voice into one take each, lines joined with `[long pause]`.
3. `dl.py` downloads finished takes; session/generation ids are in `elevenlabs_sessions.json` / `gen_ids.json`.
4. `align.py` + `snap.py` cut each take into lines using ElevenLabs word timings, snapped to the nearest real silence.
5. `process.py` trims, applies per-character treatment (intercom producer, robot wasp, tripled Sprocket Sisters,
   pitched boss/enemy variants of shared voices) and loudness-normalises to −15 LUFS mono 64 kbps.
6. `proc2.py` trims and normalises music (−17 LUFS, 96 kbps) and SFX (peak −1 dB, mono).

The game reads `audio/manifest.json` (events → variants → clip sequences; boss-specific lines carry `b`).
