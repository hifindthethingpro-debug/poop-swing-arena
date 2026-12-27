# Poop Playground

A 3D WebXR game with a physics sandbox and match lobby. Choose a color, then start a bot match and fight by throwing the props.

## Controls

- VR: hands follow the controllers; touch the floor or table to brace, then push to move or jump. Right thumbstick turns, trigger grabs/releases, and grip squishes a held prop.
- Desktop: WASD moves, right mouse looks, click grabs/releases, and right-click squishes a held prop.
- Press `R` or use **Reset Props** to return everything to the table.
- Match lobby colors: orange, red-orange, yellow, green, blue, purple, white, and black.
- Bot matches use seven colored opponents; hit them with tossed props. People mode is not live yet: an online matchmaking backend must be provisioned before real-player matches can start, and the game will not substitute bots for people.

The room uses the headset's local-floor tracking and gravity. Your body falls back to the floor after pushing off; your hands stay aligned with the controllers and only stop at a surface when the controllers reach it. Props fall, bounce, and settle on the table or floor.
