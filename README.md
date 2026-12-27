# Poop Playground

A small 3D WebXR physics sandbox: pick up the props on the table, toss them around, or squish them.

## Controls

- VR: hands follow the controllers; touch the floor or table to brace, then push to move or jump. Right thumbstick turns, trigger grabs/releases, and grip squishes a held prop.
- Desktop: WASD moves, right mouse looks, click grabs/releases, and right-click squishes a held prop.
- Press `R` or use **Reset Props** to return everything to the table.

The room uses the headset's local-floor tracking and gravity. Your body falls back to the floor after pushing off; your hands stay aligned with the controllers and only stop at a surface when the controllers reach it. Props fall, bounce, and settle on the table or floor.
