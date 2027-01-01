# Recheck of the audit's bug fixes, 2026-12-31

Reviewed commit: `5db5157` (`origin/master`). The bug numbers are those of the audit report, `SLOP_AUDIT.md`, which was never committed. It lists 18 bugs. The "17 fixes" are B1 to B9 and B11 to B18. B10 was fixed only in part and is judged here as well.

**STATUS: DRAFT. Rows marked PENDING have not been run yet.**

How each was checked:

- **Undone:** the fix was taken out in memory and `tools/check.mjs` was run again. A good test fails then.
- **Read:** the change was read, with the code around it. There is no test for it.

## The fixes

| # | Fix | Verdict | Test fails without it? |
|---|---|---|---|
| B1 | Low ceilings no longer throw the player | Holds | Yes: 15.52 m in one frame at 558.9 m/s, as the audit measured |
| B2 | A map click on the library stair puts the feet on it | Holds | Yes: feet at -0.53 m |
| B3 | Ducks stay in the pond | Holds | Yes: 307 times ashore, 116 in a boulder |
| B4 | Graphics changes the size of the crowd | PENDING | PENDING |
| B5 | Help button on phones | Holds (read) | `tools/tour.mjs <folder> phone` covers it, not run here |
| B6 | Map clicks do not end in closed courtyards | PENDING | PENDING |
| B7 | Grove walls match their drawing | Holds (read): each piece is drawn to 0.47 m and solid to 0.47 m | No test |
| B8 | The fourth turtle sits on a boulder | Holds: its new spot is a boulder inside the pond, the old one was outside | No test |
| B9 | Students do not appear inside the library stair | PENDING | PENDING |
| B10 | Steps of Live Oak Hall and Plaza del Sol are solid | Holds for those two. The Chaparral stair is still not solid | Live Oak: yes. Plaza del Sol: PENDING |
| B11 | Pinch and two fingers on the map | Holds (read), with one gap: see N4 | No test |
| B12 | A second finger does not take over the stick | Holds (read) | No test |
| B13 | Keys do not stick after Cmd | Holds (read), not tried on a Mac | No test |
| B14 | Scrolling on the start screen is ignored | PENDING | No test |
| B15 | The loading bar counts the pictures of people | Holds: all 10 picture files are listed, and every listed file is one the game downloads | No test |
| B16 | Grass follows Graphics at once | Holds (read) | No test |
| B17 | The Muriel Pollia pool carries feet at its water | Holds (read): the solid top is never below the water now | No test |
| B18 | README names Node 22 | Holds, same as `package.json` | Not needed |
