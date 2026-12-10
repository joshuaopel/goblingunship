# pilot_rivet

- Latest Tripo task IDs: image `b256fef3-7982-47f1-a81c-9c926490e6cd`; rig check `7e042fc2-3fe3-4bb2-b3ec-472bc0f40b9e`; biped rig `f7e0e888-6242-4780-a228-ca419be862e7`; final retarget `90ca1ea0-03c6-4582-a0c1-002a4d0b0d3c`.
- Credits: 125 for this regeneration (50 image, 25 rig, 50 retarget); 250 cumulative including previous version. Rig check free.
- Blender Z-up front: +X, face and jacket front. Long axis: none; upright biped.
- Skeleton: 78 bones in one GLB skin. No morph targets or blend-shape animation.
- Exact GLB animation clips: `fall`, `hurt`, `idle`, `run`, `shoot`. All five contain skeletal transform channels; retarget requested in place with baked animation.
- Issues: Blaster grips the right hand and points down in bind pose. Confirm its motion during `shoot` in game. Tight red scarf, brown jacket, forehead goggles. The final Tripo retargeted GLB was copied byte-for-byte with no decimation, re-export or Blender edit.
