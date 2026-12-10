# chopper_rival_a

- Tripo task ID: `e0ba7473-f705-42d5-a0aa-8bb82014b823` (`multiview_to_model`, v3.1, raw face limit 30,000). Inputs: matched orthographic `front`, `left`, `back`, `right` in `art/raw/concepts/chopper_rival_a/`; `top` there for visual alignment review.
- Credits: 30 this regeneration; 120 cumulative including earlier Scattershot versions.
- Blender Z-up front: +X, twin cannon noses. Long axis: X, nose to tail.
- Measured top-view yaw error: +0.92° from the cabin XY principal axis. Side-view skid baseline pitch: +0.03°; front-view roll: -0.02°. Bottom Z: 0.000 (normalized raw units). The skids and tail boom appear level in orthographic side view.
- Bounding box X/Y/Z: 1.003 × 0.759 × 0.519 (normalized raw units). Length / hull width including skids and excluding the rotor: 1.607. Overall height / length: 0.517.
- Mirror check: 95th-percentile mirrored hull deviation 1.52% of width (mean 0.80%). The small tail rotor is the intended side-specific exception.
- Main rotor hub X: 0.383 of total length measured from the +X nose (target 0.30–0.40). Rotor is the topmost assembly; no other feature enters the top 14% of height. Four broad blades intersect the hub and original Tripo rotor, and the cabin, straight tail and skids appear attached.
- Issues: Tripo made the rotor blades too thin and the hull 1.81× longer than its skid width. Blender added broad attached blades, widened Y by 13%, leveled and grounded the unrigged GLB. Check rotor separation/spin after game cleanup. No letters or logos seen.
