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
