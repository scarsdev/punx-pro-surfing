# Placeholder and third-party assets: clear before any public build

These are fine for private prototyping. Before anything is distributed (a public demo,
store build or trailer), each needs a licence or a replacement. Recorded 28 Sep 2026. This is
an inventory, not legal advice.

| Asset | Where | Status | Action before release |
| --- | --- | --- | --- |
| Street Fighter II / Alpha / III / IV music and QSound logo (10 tracks, including the Kanzuki stage and Ryu's theme) | `public/audio/extra/`, `public/audio/music/extra/` | Commercial game soundtrack (Capcom) | Replace with original or licensed music |
| Commercial songs (e.g. Boards of Canada, Air "Alone in Kyoto", Armand Hammer) | `public/audio/music/` | Commercial recordings | License them or replace them |
| Uploaded surf films (e.g. a Kelly Slater film, "raw irons") | `public/audio/user-library/*.mp4` (not in git, not in builds) | Third-party films | Keep them out of builds (now the default) and don't use them in shipped screens |
| First surfer's select body (was a real surfer's name and likeness; Nov 24 2026: original character Cletus Rawlins, ids, names and portraits replaced) | `public/assets/characters/cletus-rawlins/`, `anatomy-select-pose.ts`, debug/anatomy | The mesh is CC0 (MakeHuman) | Done for names, ids, portraits and looks; source file names and comments cleaned the same day |
| Real surf breaks and locations | break profiles, scenery, names | Place names are generally usable. Real contest, brand and venue marks are not. | Avoid event and brand marks |
| Location photographs (Cloudbreak "Colombo" credit, Teahupoʻo water-level photo) | `public/assets/coast-photos/` (`sources.json`) | User-supplied third-party photos | Get the photographer's licence or replace with the generated/own panoramas |
| AI-generated panoramas | `public/assets/coast-photos/*-panorama.png` | Generated in-session | Check the image tool's terms for commercial use |
| Quaternius Universal Base Characters (free tier) | `public/assets/surfer-prototype/`, `surfer-v4/`, `tavarua-cc/` | Licence files included | Keep the licence files with builds |
| Coral reef seabed texture (derived from a user-supplied underwater reef photo and a porous-rock photo, colour-corrected and tiled) | `public/assets/water/coral-reef-bed.jpg` | User-supplied third-party photos | Confirm the photos' licences or replace with a CC0/own texture |
| Barnacled sea-rock texture set (3dtextures.me "Sea Rock 001": colour, ambient occlusion, roughness, height; the height re-saved as JPEG), on Nias's bared reef shelf and coral heads (suck-shelf-visual.ts) | `public/assets/water/sea-rock-*.jpg` | Supplied by the user (downloaded Oct 5 2026) | Confirm 3dtextures.me's licence terms for commercial use |
| Sand and rock seabed textures (the user's beach-sand photo, neutralised to a detail map; the user's porous reef-rock photo, relit and made seamless) | `public/assets/water/sand-bed.jpg`, `public/assets/water/rock-bed.jpg` | User-supplied third-party photos | Confirm the photos' licences or replace with CC0 scans |
| ocean-simulation (MIT), ShoreBreak, Clearwater, NAGI ocean (MIT) code | `src/vendor/`, see `THIRD_PARTY_NOTICES/` | Notices present | Ship the notices |
