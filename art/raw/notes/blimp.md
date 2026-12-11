# blimp

- Tripo task ID: `3a3cecc2-c37f-401a-82cd-294cb7787259` (`multiview_to_model`, v3.1, 30,000 raw face limit, detailed hand-painted non-PBR texture).
- Credits: 40 for this corrected generation; 160 cumulative for this slot, including 20 for a rejected smooth repaint trial and 40 for the first painted multiview with a bad side view.
- Inputs: painted orthographic `front`, `left`, `back` views in `art/raw/concepts/blimp/`. The `left` view was corrected to show the goblin face only in profile and the side propellers edge-on at the gondola midpoint. The `top` view documents top-face paint. The original boss concept and game comic art informed these views.
- Blender Z-up front: +X, balloon nose and goblin face. Long axis: X, nose to tail.
- Top-view yaw error: -0.06° from the balloon XY principal axis. Side-view balloon pitch: +0.60°. Front-view roll: -0.77°. Bottom Z: 0.000 normalized raw units.
- Bounding box X/Y/Z: 1.001 × 0.503 × 0.682 normalized raw units, matching the approved prior model's dimensions within 1%. Overall height/length: 0.68.
- Mirror check: 95th-percentile surface deviation 2.53% of width (mean 1.16%); balloon, gondola, struts, fins and side propellers appear aligned and attached.
- Animation-ready parts: `blimp_body` (27,943 triangles), `blimp_rotor_port` (511 triangles, pivot X/Y/Z -0.030/+0.205/0.117), `blimp_rotor_starboard` (424 triangles, pivot -0.030/-0.205/0.117). Blender Z-up: port = +Y, starboard = -Y; spin both around their local X axes. The three named mesh objects and pivots were verified after GLB reimport; preserve the rotor objects as separate nodes during cleanup.
- Issues: The first painted side concept put a front-facing face and full propeller discs in a side view; the corrected Tripo mesh shows those features head-on only from the front. Blender leveled, grounded and scaled this unrigged GLB to the previous bounding dimensions, then separated the two rotor assemblies without changing the silhouette. No visible floating parts, text, or logos.
