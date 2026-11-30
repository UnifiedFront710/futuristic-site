# NEXUS — futuristic-site

An explorable 3D city in the browser. You spawn in the **Central Plaza**, walk the **Grand Concourse**, and step through doors into buildings:

- **Command Nexus**: read your inbox and the public channel on giant curved screens, then reply from the comms terminal.
- **Prism Newsroom**: wall-sized screens for World, USA and Markets, with a ticker band around the room.
- **The Spire**: a glass curtain-wall skyscraper with an external glass elevator. Halfway up the track splits: stay on the mast or take the spiral around the tower to the Sky Deck at 350 m.
- **Sectors 05–08**: sealed for now, ready for new spaces.

## Run it locally

No build step is needed. Serve the folder with any static web server:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Controls

| Desktop | Phone / tablet |
| --- | --- |
| WASD / arrows to move, mouse to look | Left thumb stick to move, drag right side to look |
| Shift to sprint, Space to jump | Push the stick to the edge to sprint, JUMP button |
| E to interact, Esc to release the mouse | USE button to interact |

## How it's built

- **three.js** (vendored in `vendor/three`, no CDN needed).
- **Custom shaders** (`js/engine/shaders.js`): procedural night sky (nebula, stars, aurora, moon), holograms, energy doors, flowing light strips, volumetric beams, floating dust, and building windows generated from world position.
- **Procedural textures** (`js/engine/textures.js`): sci-fi floor panels with generated normal and roughness maps.
- **Rendering**: physically based materials, HDRI reflections, soft shadows, HDR bloom, ACES tone mapping, SMAA, and a cinematic pass (chromatic aberration, grain, vignette, grade).
- **Movement** (`js/engine/player.js`): momentum, sprint with FOV kick, jumping, head bob, landing dip, and collision.
- **Quality presets** (Low to Ultra) plus automatic resolution scaling when frames drop.

## Status

This is a prototype:

- Messages are stored in the visitor's own browser. Real accounts and shared messaging are next (planned: Supabase).
- News: a GitHub Action (`.github/workflows/news.yml`) collects headlines from public RSS feeds (BBC News, NPR, CNBC) and delayed quotes (Stooq) into `data/news.json` every morning. Until it has run once, the Newsroom shows clearly labeled sample stories. Run it any time from the repo's **Actions** tab ("Daily newsroom update" → "Run workflow").

## Credits

HDRIs and textures from [Poly Haven](https://polyhaven.com) (CC0): Glass Passage, Glasshouse Interior, Meadow and Sundowner Overlook HDRIs; Cobblestone Embedded Asphalt, Exterior Wall Cladding 02, Patterned Brick Wall 03, Rectangular Facade Tiles 02, Rubber Tiles, Rusty Metal Grid, Square Floor Pattern 01, Wooden Floor 01, Asphalt 02, Concrete Pavement, Concrete Wall 008, White Sandstone Blocks 02, Sandstone Blocks 05, Red Brick 03, Beige Wall 001, Factory Wall, Marble 01, Concrete Floor Worn 001, Metal Plate and Oak Veneer 01 textures; the factory kit's old brick; furniture and prop models (bed, sofas, tables, chandelier, ceiling fan, clock, chest, drawers, books, lamps, plants, dartboard, chalkboard, picture frame, goblets, camera, picnic table); street props: street lamps, metal trash cans, utility box, concrete road barriers, covered cars, coffee cart, outdoor café tables, exterior air-conditioning units.
