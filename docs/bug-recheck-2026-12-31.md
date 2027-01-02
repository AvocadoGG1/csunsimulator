# Recheck of the audit's bug fixes, 2026-12-31

Reviewed commit: `5db5157` (`origin/master`). Bug numbers are those of the audit report, `SLOP_AUDIT.md`, which was never committed. It lists 18 bugs. The "17 fixes" are B1 to B9 and B11 to B18. B10 was fixed only in part, and is judged here as well.

## Result

- **All 17 fixes hold up.** None broke anything nearby that the checks below could find.
- **B10** holds for the two stairs it covers. The Chaparral stair still is not solid, as its author said.
- **One test proved nothing.** "Frames of no length" passed with its guard taken out. It now fails without it.
- **5 new bugs were reproduced and fixed** locally, each with a test that fails on the old code.
- **1 new bug was reproduced and left alone**, because it needs a change of design.

## The fixes

**Undone** means that the fix was taken out in memory and `tools/check.mjs` was run again. **Browser** means headless Chrome, with the phone layout and real multi-touch events for the touch fixes. **Read** means that only the code was read.

| # | Fix | Verdict | How checked | Does a committed test fail without it? |
|---|---|---|---|---|
| B1 | Low ceilings no longer throw the player | Holds | Undone | Yes: 15.52 m in one frame at 558.9 m/s, as the audit measured |
| B2 | A map click on the library stair puts the feet on it | Holds | Undone | Yes: feet at -0.53 m |
| B3 | Ducks stay in the pond | Holds | Undone | Yes: 307 times ashore, 116 in a boulder |
| B4 | Graphics changes the size of the crowd | Holds | Undone, browser | Yes |
| B5 | Help button on phones | Holds | Browser | Yes, by design: `tools/tour.mjs <folder> phone` taps the button. Not tried without the fix |
| B6 | Map clicks do not end in closed courtyards | Holds | Undone, and 1,612 clicks over the whole map | Yes: 14 spots shut in |
| B7 | Grove walls match their drawing | Holds | Read: each piece is drawn and solid up to 0.47 m | No test |
| B8 | The fourth turtle sits on a boulder | Holds | Calculated: the new spot is a boulder in the pond, the old one was ashore | No test |
| B9 | Students do not appear inside the library stair | Holds | Undone, each half by itself | Yes, for both halves |
| B10 | Steps of Live Oak Hall and Plaza del Sol are solid | Holds, partial fix | Undone, each by itself | Yes, for both |
| B11 | Pinch and two fingers on the map | Holds | Browser: zooms 1 to 2 about the middle, no jump or travel when a finger lifts | No test |
| B12 | A second finger does not take over the stick | Holds | Browser | No test |
| B13 | Keys do not stick after Cmd | Holds | Browser with made-up key events, not a Mac | No test |
| B14 | Scrolling on the start screen is ignored | Harmless, and not needed | Browser, old code: the start screen covers the view, so nothing was saved up in the first place | No test |
| B15 | The loading bar counts the pictures of people | Holds | Read: all 10 picture files are listed, and the game downloads every listed file | No test |
| B16 | Grass follows Graphics at once | Holds | Browser: 4,187 to 13,712 blades without a step | No test |
| B17 | The solid top of a pool is not below its water | Holds | Undone, with a script of my own at 38 spots in that pool: feet 5.8 cm under the water without the fix, 1.3 cm with it. That 1.3 cm is how far the movement code rests below any floor | No test |
| B18 | README names Node 22 | Holds | Same as `package.json` | Not needed |

The guard against frames of no length, which the audit named without a number, also works.

Notes on B1: three parts of the fix overlap. Taking out only the "what hangs overhead" line in `push` breaks no check, because the ceiling test catches the same case. It is a second safeguard, not an error.

## New bugs, fixed here

| # | Bug | On the old code | Commit | Test |
|---|---|---|---|---|
| N1 | Cars push a jetpack that flies over them | 0.95 m sideways in one frame, 60 m up | `9e013dc` | `check.mjs` |
| N2 | A map click near the edge of the map can land outside the walkable area. The player snaps back, sometimes into a wall | 37 of 1,920 clicks 16 to 24 m from the edge landed outside, moved back up to 23 m, and 5 could hardly move | `923b191` | `check.mjs` |
| N3 | A window resized, or a phone turned, while the campus loads leaves the picture stretched until the next resize | Shape 0.83 in place of 1.78 | `aae2e7e` | `play.mjs` |
| N4 | With the game open in two tabs, a stamp in one wipes the stamps the other saved since | "housing" gone from the saved passport | `bfbaa73` | `play.mjs` |
| N5 | The card of the Earthquake Garden cannot be read, because that of "Epicenter (not)" replaces it at once | On screen for 66 ms, now 4.5 s | `bfbaa73` | `play.mjs` |

Commit `acc5bfa` repairs the test of frames of no length.

## Found and not fixed

- **People stand on air over pools.** Someone who jumps or flies onto a pool stands 0.2 to 0.55 m above the water at most of the 34 pools and ponds where this could be measured, the Duck Pond among them. One height serves both to keep walkers out and to carry whoever lands there. Lowering it would let people walk onto the water, and a separate wall would throw whoever lands in the middle out to the rim. **Fixed on 2027-01-01:** whoever lands on water now swims, or wades in fountains and hot tubs, and can climb out at every open side. Tested by `npm run check` and `play.mjs`, both through `tools/pools.mjs`.
- **The Chaparral zigzag stair** can still be walked through (the rest of B10).

## Looked for and not found

- 420 random runs of 14 s on foot, skateboard, scooter and jetpack over the main campus, at 60, 30 and 20 frames a second: nobody got stuck, was flung or fell through the ground.
- 320 students for 40 s at each of three places: none walked on the spot.
- A map left open under a held mouse button does not keep dragging.
- The game has no money. Its only saved progress is the passport, and its only other saved value is the Graphics setting.

## Final run

`npm run check`, `npm run build` (with the typecheck), `tools/play.mjs`, `tools/tour.mjs` (all 20 places stamped) and `tools/tour.mjs <folder> phone` all pass.

**Not tested:** a real phone, a real Mac, lost graphics memory, and the `data:*` tools.
