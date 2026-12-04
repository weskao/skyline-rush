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
