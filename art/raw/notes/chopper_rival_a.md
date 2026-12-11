# chopper_rival_a

- Tripo task ID: `ece2b69f-936e-48ed-aaf7-78510f51837b` (`multiview_to_model`, v3.1, 30,000 raw face limit, detailed hand-painted non-PBR texture).
- Credits: 40 this generation; 160 cumulative for this slot.
- Inputs: newly painted orthographic `front`, `left`, `back` views in `art/raw/concepts/chopper_rival_a/`; the new `top` view defines the striped green roof and rotor paint. Their style follows the existing game vehicle art.
- Blender Z-up front: +X, twin cannon muzzles and windshield. Long axis: X, nose to tail.
- Top-view yaw error: +1.34° from the cabin XY principal axis. Side-view skid-baseline pitch: +0.08°. Front-view roll: -0.12°. Bottom Z: 0.000 normalized raw units.
- Bounding box X/Y/Z: 1.004 × 0.735 × 0.510 normalized raw units. The hull including side pods and skids is chunky, approximately 1.5–1.6× as long as wide; overall height/length 0.51.
- Mirror check: 95th-percentile mirrored surface deviation 2.17% of width (mean 1.08%). The small side tail rotor is the intentional exception.
- Main rotor hub X: 0.414 of total length from the +X nose, just aft of the earlier 0.30–0.40 target but directly over the cabin. The rotor is topmost; Blender reinforced Tripo's thin rods with four broad attached blades, cream tip bars and a brass hub.
- Issues: Blender leveled the skids, widened the hull slightly, compressed height to keep the approved size class, and grounded this unrigged GLB. A narrow diagonal Tripo rod near the rear cabin remains visible in the raw top view and may disappear after decimation. No visible floating parts, text, or logos.
