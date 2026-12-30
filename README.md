<img src="assets/icon.svg" width="64" height="64" alt="">

# CSUN Simulator

California State University, Northridge at full size, in a browser. Walk it, skate it, or fly over it with a jetpack.

![The University Library from the lawn](assets/screenshot.jpg)

Unofficial. Not affiliated with or endorsed by CSUN. Created in [T3 Code](https://t3.codes), inspired by and partly built on [UCSD Simulator](https://github.com/brianzliu/ucsd-simulator).

## Run it

Needs Node 22 or newer.

```
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
```

## Controls

| Key | |
| --- | --- |
| WASD, mouse | Move, look |
| Shift / Space / C | Faster / jump or climb / sink with the jetpack |
| V, or 1 to 4 | Feet, skateboard, scooter, jetpack |
| E | Talk to someone |
| M | Map and Matador Passport: click to travel |
| T, H | Skip two hours; help, time of day and graphics |

Phones get a stick and buttons.

## How the campus is made

Nearly everything comes from open data, so the layout, heights and trees are measured, not guessed.

| Data | Gives |
| --- | --- |
| OpenStreetMap | Outlines, names, roads, walks, courts |
| USGS lidar, 2023 | Ground, roof heights, position and size of about 13,700 trees |
| USDA NAIP aerial, 2022 | Lawn, paving, soil or asphalt |

`npm run data:fetch`, `data:lidar` and `data:build` rebuild it. The first lidar run downloads about 2,200 tiles into `data/cache`. You only need these to refresh the map; the results are in `public/`.

**What is modelled by hand, after photographs:** the library, the Earthquake Garden, the “csun” letters, the matador, the Ralph Prator Fountain, the sculptures “Unbound” and “Two Up, Two Down”, the entrance signs, the planetarium dome and the Autodesk Technology Engagement Center. That center opened in 2025, after the map data was gathered, so its footprint is estimated from its plot and from photographs. The Soraya, Manzanita Hall, the Student Recreation Center, Sierra Tower and the B3 stair have hand-made parts on their surveyed walls. **What is approximate:** facades use patterns chosen in `src/world/buildings.ts`. About a dozen campus buildings have one picked to match photographs, the rest a generic one. Shapes and heights are real. Buildings have no interiors.

## Where to change things

- `src/world/places.ts`: passport places and their text
- `src/game/crowd.ts`: what students say (`LINES`)
- `src/world/buildings.ts`: style and colour of each building
- `src/world/sculptures.ts`, `architecture.ts`: works of art, and hand-made parts of buildings
- `src/world/library.ts`: the example to copy for another hand-made building

## Checks

With `npm run dev` running and Chrome installed:

```
npm run typecheck
npm run check                # walks and flies through the campus in Node, needs neither of the two
node tools/cast.mjs          # packs the people the game uses out of data/people, after giving someone new a part
node tools/play.mjs          # plays with real key presses
node tools/tour.mjs <folder> # travels to every place, saves pictures
node tools/shots.mjs <folder> name=x,y,z,tx,ty,tz@hour
```

Licence: [MIT](LICENSE) for code. Data and assets: [CREDITS.md](CREDITS.md).
