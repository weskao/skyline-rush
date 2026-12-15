# Mobile HUD 3× artwork

The Settings → Display & HUD source-art gallery has been removed. Its 17 preview-only WebPs no longer ship in the game. The artwork archive is historical and not a source of runtime controls.

The existing race HUD still loads `public/feature-assets/mobile-controls-hud/raster/hud-nitro@3x.webp` (216 × 216). Its translated text and meter remain usable even if the image is unavailable. No touch controls, settings icons, or input handlers were removed.

The regression tests cover gallery removal at desktop and mobile sizes, the retained NITRO raster, and working control and meter fallbacks.
