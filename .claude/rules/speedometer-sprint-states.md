---
paths:
  - "src/RaceSpeedometer.vue"
  - "src/reference-speed-face.css"
  - "src/motorsport-reference-finish.css"
  - "tests/motorsport-speedometer-sprint-browser.spec.js"
---

# One speedometer face across sprint states

- The responsive gauge frame, needle/rim path, tick positions, digit type,
  centred KM/H and reserved caption stay fixed when BOOST or NITRO starts or
  stops. Never exclude `[data-sprint-tier]` from a geometry rule: that drops the
  gauge back to a smaller face and puts KM/H beside the number mid-race.
- Use the shared sprint ladder's `--tier-core` and `--tier-rim` only for paint,
  with the live caption also naming the tier. Retain the normal cyan-to-warm
  scale, debuff effects, edited controls, foldable fallbacks and forced colors.
  Do not add another speed reading, layout write, or permanent animated frame.
- The live regression drives the real mounted race through idle, BOOST, NITRO
  and both, comparing the face, digits, unit and all 24 tick boxes. Keep both
  touch orientations, tablet and hinge cases in the matrix.
