# blimp

- Tripo task ID: `5f4f18bf-68dc-4e3c-ba18-d5506d68aca0` (`multiview_to_model`, v3.1, 30,000 raw face limit, detailed hand-painted non-PBR texture).
- Credits: 40 for the delivered generation, plus 20 for an unsuccessful repaint trial of the prior mesh; 120 cumulative for this slot.
- Inputs: newly painted orthographic `front`, `left`, `back` views in `art/raw/concepts/blimp/`. The new `top` view documents the top-face paint design. The original boss concept and game comic art informed these views.
- Blender Z-up front: +X, balloon nose and goblin face. Long axis: X, nose to tail.
- Top-view yaw error: +0.54° from the balloon XY principal axis. Side-view balloon pitch: +0.16°. Front-view roll: -0.66°. Bottom Z: 0.000 normalized raw units.
- Bounding box X/Y/Z: 1.002 × 0.503 × 0.679 normalized raw units, matching the approved prior model's dimensions. Overall height/length: 0.68.
- Mirror check: 95th-percentile surface deviation 4.94% of width (mean 2.19%); stitched patches create most of the surface variation, while the balloon, gondola, struts, fins and side propellers appear aligned and attached.
- Issues: Tripo's first repaint kept the old shape but remained too smooth, so it was rejected. The delivered multiview model has pronounced seams, rivets, repairs, and a readable face. Blender leveled, grounded and scaled this unrigged GLB to the previous bounding dimensions. No visible floating parts, text, or logos.
