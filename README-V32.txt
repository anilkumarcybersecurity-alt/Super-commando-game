SUPER COMMANDO V32 – TACTICAL ACTION EDITION

V32 continues the supplied V31 game source. It is an upgrade of the same 2D Canvas side-scrolling game, not a separate game.

V32 upgrades:
- Added a new 4×2 action sprite sheet with eight commando poses: ready, running, airborne/leaping, alternate running, crouching, low aiming, firing, and reloading.
- Player pose now changes based on movement, jump, crouch, fire and reload state.
- Enemy soldiers use the new commando action artwork with a darker tactical treatment and simple idle/movement pose changes.
- Updated the former AIM ↑ button label to UP / AIM for clearer touch-control identification.
- Added ejected shell visual particles on firing.
- Improved sprite rendering size, smoothing and contrast.
- Fixed the aim animation target initialization.
- Preserved V31's existing stages, boss progression, weapons, enemy AI, score, sound, pause, power-ups and local progress.
- Updated service worker cache and app manifest to V32.

TECHNICAL NOTE
This remains a 2D Canvas side-scroller with high-detail raster action sprites. It is not a full 3D game. The generated sprite sheet is a set of eight discrete poses; animation is frame-switched rather than a skeletal 3D rig.

INSTALL
1. Extract this ZIP.
2. Replace the existing repository files with index.html, game.js, sw.js, manifest.webmanifest and the complete assets folder.
3. Commit to the main branch used by GitHub Pages.
4. Reopen the GitHub Pages URL on iPhone. If an older cached build appears, close the Home Screen app fully and reopen it.

CONTROLS
Joystick = move; UP / AIM = shoot upward; JUMP = jump; CROUCH = crouch; RELOAD = reload; FIRE = shoot; weapon button = cycle weapons; pause = pause/resume.
