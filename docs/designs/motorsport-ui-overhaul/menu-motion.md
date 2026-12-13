# Motorsport menu motion

## Reference pass

- [Gran Turismo 7: World Circuits](https://www.gran-turismo.com/us/gt7/manual/worldcircuit/10) documents the track and event selection hierarchy. Use a full-screen reveal for entering a gallery; within it, selecting a track doesn't launch the screen transition again.
- [Forza Motorsport: official career mode demonstration](https://www.youtube.com/watch?v=0lNR2Kk_f4Y) is a reference for the flow from event selection to preparation, not for copying artwork or timings. Finish the navigation promptly and keep the dominant menu actions readable.
- [Material Design for Driving: Motion](https://developers.google.com/cars/design/android-auto/design-system/motion) distinguishes shared-axis movement for related destinations from a quieter fade for a context change. Skyline Rush borrows that distinction, with its own timings and visuals.

## Storyboard

| Path | Motion | Interaction contract |
| --- | --- | --- |
| Home → Mode or Track | Header and gallery travel 18px inward at desktop sizes, 10px on phones, over 240 ms. Title and content come in together without moving or rescaling the actual screen. | Focus and scroll initialization are synchronous. A card tap doesn't replay the transition. |
| Returning from Mode or Track | The screen fades over 120 ms. Its last frame holds until history returns to Home so the previous view can't flash back. | Back, Done and Escape use the same return. Browser Back and forced race transitions are immediate. Track loading still owns its progress and cannot be interrupted. |
| Garage and Photo Studio | Side controls use the same restrained entrance, while the live 3D canvas stays fixed. | Existing camera, back stack and native dialog focus remain in charge. |
| Pause and Results | Content comes up by 9px as it fades in. The toolbar, scenery, and gameplay transition are unchanged. | No staggered delays for controls, results or accessibility. |
| Reduced motion, VFX Comfort, forced colors | No new navigation movement. | Same layout, focus and outcomes. |

No sweeping reflection, extra outline, camera movement, or prerecorded frame is added. The existing track selection ring and its no-shimmer behavior remain separate from screen navigation.
