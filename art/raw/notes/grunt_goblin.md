# grunt_goblin

- Latest Tripo task IDs: image `cbf0abd2-a811-4c22-a573-b1589c024f6b`; rig check `835b8318-4589-4c3d-bf01-4c9fae1c8556`; biped rig `92ff4252-8c6f-4605-9698-d6530a06aa78`; final retarget `0476b8e2-5253-4d42-a86b-6e16fce02475`.
- Credits: 125 for this regeneration (50 image, 25 rig, 50 retarget); 250 cumulative including previous version. Rig check free.
- Blender Z-up front: +X, face and red vest. Long axis: none; upright biped.
- Skeleton: 78 bones in one GLB skin. No morph targets or blend-shape animation.
- Exact GLB animation clips: `fall`, `hurt`, `idle`, `run`, `shoot`. All five contain skeletal transform channels; retarget requested in place with baked animation.
- Issues: Blunderbuss touches both hands across the waist in bind pose. Verify the two-hand grip during `shoot` in game. Dented pot helmet with amber slit and red padded vest. The final Tripo retargeted GLB was copied byte-for-byte with no decimation, re-export or Blender edit.
