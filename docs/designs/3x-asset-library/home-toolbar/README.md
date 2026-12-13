# Home toolbar artwork

Transparent GPT-generated airflow and settings glyphs for the top toolbar; the Airflow
control inside Settings uses the same wind artwork. The icons carry no trigger, label,
or state logic; the native buttons still own all three, and the original SVGs cover
download failures and forced colors.

| Working source | Runtime WebP | CSS size |
| --- | --- | --- |
| `toolbar-airflow@3x.png` | `public/feature-assets/race-lobby/toolbar-airflow@3x.webp` (54 × 54) | 18 × 18 |
| `toolbar-settings@3x.png` | `public/feature-assets/race-lobby/toolbar-settings@3x.webp` (66 × 66) | 22 × 22 |

The two complete silhouettes were separated from the larger generated sheet, sized down
without upscaling, and exported on transparent 3× canvases. Convert temporary copies
with Polytool 6.1.0's `towebp -c -q 96`; it removes source files after conversion.
