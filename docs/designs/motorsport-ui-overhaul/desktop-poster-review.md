# Desktop-only upcoming track poster review

The chooser's final six previews originally reused 568 × 205 banner
JPEGs. The desktop poster shape cut off most of each banner; the same
wide originals still work in the compact chooser, Home and footer.
No chooser layout, size, control, availability, label or canonical
JPEG changed.

| Track | Focus retained in the new desktop crop |
| --- | --- |
| Dune Tempest | Complete set of stone rings receding into the sandy course; the new poster is vehicle-free. |
| Monsoon Ruins | Mossy road arch and terraced waterfalls, both visible. |
| Skyfall Archipelago | Linked floating islands, bridge and clouds. |
| Volcanic Crown | Uncut summit and eruption above the tarmac and lava banks. |
| Stormline Megacity | Neon wet bend, yellow route chevrons and the billboard in its wider city context. |
| Frostbite Canyon | Glacial arch, reflected ice road, waterfalls and aurora. |

The corresponding `*-desktop.webp` exports use native 971 × 1619 source
pixels and are not upscaled or labelled @3x. Desktop uses a responsive
picture source with the same wide-screen condition used for the other
posters. The original banner remains the fallback on other layouts,
when a poster cannot load, and for slots designed for the existing
panoramas.

Browser verification exercised 1440 × 900 and 1920 × 1080 desktop
chooser slots, 390 × 844 and 844 × 390 phone views, a simulated hinge,
and failure of an individual poster. The tested art boxes support
at least 3 source pixels per CSS pixel at 1440 and at least 2.8 at
1920. The selected preview and Home still load the canonical JPEG.
Both standard and trial Vite builds passed the locked-bundle audit.

## Atlas expansion audit (2026-12-08)

The earlier density figures apply to the original resting slots for the six
upcoming tracks. A real Chromium audit on `17b9b4c` checked the decoded
WebPs in every resting and expanded slot, with the selected Frostbite slot
also rechecked after switching categories. Density is the lower of native
width divided by box width and native height divided by box height, accounting
for the actual cover scale.

| Viewport | Existing tracks, resting | Upcoming tracks, resting | All tracks, expanded |
| --- | --- | --- | --- |
| 1440 × 900 | 2.904–2.998× | 3.061× | 2.544–2.683× |
| 1920 × 1080 | 2.719–2.807× | 2.866× | 2.118–2.234× |

Frostbite's restored slot was identical to its explicitly selected slot at
both widths. The expanded crop still needs higher native art; this audit
does not change the picture source, reference, controls or quality gates.
A separately composed wide desktop derivative should keep the landmarks
listed above. At 1920 × 1080 the selected box was 458.39 × 559 CSS pixels,
so a matching crop needs at least 1376 × 1677 native pixels for 3× before
any additional cover crop. Leave the phone, folded, Home and footer
panoramas unchanged.

### Exact-revision visual evidence

An artwork-only change under `public/feature-assets/track-posters/` triggers the Motorsport visual workflow. Check its commit SHA against the submitted artwork. The ordinary gallery frame in the 144-screen matrix is not an expanded-poster or tab-restoration check.

For any replacement, retain the all-track density check and additionally capture Coast and a replacement with a key landmark at 1440 × 900 and 1920 × 1080: unselected, fully expanded, and the first visible frame after returning to the selected category. Keep the landmark and card edges visible and retain the settled selection without replay. Recheck that phones and simulated folds do not fetch the desktop posters and that a failed WebP still falls back to the canonical panorama. Do not reset unrelated baselines.

### Registered native desktop redraws

The wider derivatives in this batch use two separately rendered native detail
tiles per approved poster, with a shared vertical overlap registered to its
original road and landmarks. The final rasters only crop, align and blend
the overlapping renders; they do not scale up either the old poster or either
tile. This keeps space at the sides for the expanded crop without cropping away
the landmarks when the card is narrow.

| Desktop asset | Native output | Landmark parity |
| --- | --- | --- |
| `coast@3x.webp` | 1488 × 1768 | Sea arch, sunset, palms, and the yellow-lined right turn |
| `neon@3x.webp` | 1441 × 1812 | Cyan viaduct, central spire, pink towers and rain reflections |
| `canyon@3x.webp` | 1481 × 1812 | Red sandstone, sunset, concrete bridge and the river below |
| `aurora@3x.webp` | 1481 × 1813 | Green aurora, full moon, snowy peak and turquoise beacons |
| `spiral@3x.webp` | 1488 × 1809 | Cylindrical tower, cloud sea and the blue-lit suspended bend |
| `taipei@3x.webp` | 1480 × 1809 | Red-brick tower, three-arched gateway, road and tree canopy |
| `tokyo@3x.webp` | 1491 × 1807 | Orange lattice tower, wood houses, cherry blossoms and wet crosswalk |
| `alpine@3x.webp` | 1488 × 1813 | Stone rail viaduct, snow peaks, forest and a warm tunnel |
| `coastal@3x.webp` | 1484 × 1805 | Red-topped lighthouse, sea bridge, slate sky and sea spray |
| `cosmic@3x.webp` | 1482 × 1776 | Blue ringed planet, purple gate, asteroids and glossy road |
| `dune-tempest-desktop.webp` | 1480 × 1821 | Receding stone rings, wind-driven sand and sunset ruins |
| `monsoon-ruins-desktop.webp` | 1473 × 1808 | Mossy arch, terraced waterfalls and reflected tropical rain |
| `skyfall-archipelago-desktop.webp` | 1488 × 1804 | Connected floating islands, cyan loop, waterfalls and cloud sea |
| `volcanic-crown-desktop.webp` | 1489 × 1808 | Uncut summit and ash column, lava banks and blue road reflections |
| `stormline-megacity-desktop.webp` | 1464 × 1824 | Holographic billboard, chevrons, magenta expressway and wet reflections |
| `frostbite-canyon-desktop.webp` | 1475 × 1785 | Aurora, glacial arch, waterfalls and the reflected ice road |

The joined masters were encoded with `Polytool towebp --current-only
--quality 86` at `4fdd4d9e6a2bd2bea987a00b5acc0c91dfa78727` using cwebp 1.6.0.
The mobile and folded JPEGs, chooser geometry, Home and briefing art are
unchanged. The embedded preview shows the actual desktop WebPs. These files do not imply that the rest of the Atlas meets the expanded 3× target.

Chromium confirmed at least 3× source pixels per painted CSS pixel for the
rebuilt files at 1440 × 900 and 1920 × 1080, in resting and explicitly selected
states and on the first frame restoring the selected category. Review of the
captured cards confirmed that the arches, canyon crossing and central city spire remain visible in the
narrow and expanded crops. The selection badge and footer were not changed.

The desktop batch covers all 16 posters. For compact layouts the canonical
panoramas remain unchanged. At 430 × 932 the existing full-height overscan
painted the 410px Coast image at 153.6 CSS px (2.67×). The tall phone card and
touch landscape rail now give the actions their own subtle backing and
paint the photo above it at no more than 124 CSS px before overscan (135.8
CSS px after it, or at least 3×). Card and control geometry did not shrink.
The original World Tour density check now passes without changes to its
threshold/source assertions, and the actual touch rotation test covers eight
viewports, independent download and map controls, 44px pinned actions,
forced colors and a return to Home. Desktop and fold layouts stay independent.

The candidate visual job collects expanded and category-restored evidence
for the exact revision in addition to the default gallery capture. No
redesign or preservation reference was reset.
