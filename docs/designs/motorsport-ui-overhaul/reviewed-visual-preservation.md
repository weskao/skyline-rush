# Scoped visual preservation review — 2026-12-06

The owner approved updating only reviewed screen bounds. This is not a change to the original comparison artwork, a similarity score, physical-device approval, or permission to merge or release.

The recorded reference is `8f90b2b6167c74149ae0f27db779345917608f3a`, a separate revision captured in [visual evidence run 47658062045](https://github.com/weskao/skyline-rush/actions/runs/47658062045). The pinned original, prior preservation and Mode gallery revisions remain unchanged. The preservation comparator uses the new measurements only for the explicitly listed viewport, locale, scene and selector. All other bounds keep their existing references. Scene metadata, visibility, the existing 1.5%-of-viewport tolerance and the original artwork comparison still apply to all cases.

| Reviewed screen | Scene cases | Intended layout change |
| --- | ---: | --- |
| Mode selection | 12 | Full-screen gallery and repositioned mode cards; underlying setup only where fullscreen changed its geometry. |
| Track selection | 12 | Full-screen carousel or grid, taller art, fixed action dock and route controls. |
| Racing HUD | 8 | Wider speed digits within the same instrument. |
| Countdown | 8 | Compact countdown and aligned telemetry; touch controls are not rebaselined. |
| Victory and ordinary results | 20 | Reordered outcome and metrics, reachable reward reader and separate action dock. |
| Settings | 12 | Larger dialog, updated audio group and inset Close control. |
| Garage studio | 6 | Compact shared Back button with the same 44 px height. |
| Pause | 3 | Compact summary and action spacing. |

For each recognized old flag, [the scoped manifest](../../../scripts/motorsport-visual-reviewed-bounds.json) records the exact normalized coordinates from Chromium. This covers 281 measurements in 81 of 144 scenes; the other 63 scenes are untouched. Replaying [the independent 06aa33e candidate captures](https://github.com/weskao/skyline-rush/actions/runs/47640774937) reduced preservation review flags from 81 to zero with no incomplete scenes. The original comparison output was byte-for-byte identical. The exact-commit hosted rerun also passed, as documented below.

The branch's standard CI [47667165966](https://github.com/weskao/skyline-rush/actions/runs/47667165966) was green on the masthead fix, including 18 Cloud Save browser cases. Forty-three compact, fold and interaction tests passed in the associated [visual job](https://github.com/weskao/skyline-rush/actions/runs/47667165834/job/146137705786). Eight additional Chromium results checks passed across narrow and tall phones, both orientations, tablet, book fold and tabletop fold; foldable cases were simulated.

## Hosted acceptance

On 2026-12-06, [visual A/B run 47671665786](https://github.com/weskao/skyline-rush/actions/runs/47671665786) on `f5f755546478ea58d8201d1bbb04bd28b7169fed` passed all six jobs. All 144 candidate screenshots were captured, the original and preservation comparisons each had zero missing scenes and zero structural review flags, and 43 compact, fold and interaction checks passed. [Standard CI on the same revision](https://github.com/weskao/skyline-rush/actions/runs/47671665766) passed with 4,287 unit passes, four skipped unit tests, five Firestore checks and 18 Cloud Save browser checks. The latest game-code commit `a4a07ae` also passed [performance A/B](https://github.com/weskao/skyline-rush/actions/runs/47667165948) and [lifecycle](https://github.com/weskao/skyline-rush/actions/runs/47667165909). The later basis refresh and this acceptance record make no game-code changes. Device coverage is browser-based, including emulated folds; it does not establish physical-device acceptance or release approval.
