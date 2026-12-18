---
paths:
  - "assets-src/cars/**"
  - "public/models/cars/**"
  - "public/feature-assets/garage-public/car-picker/**"
  - "src/car-catalog.ts"
  - "src/car-display-size.ts"
  - "src/airflow-geometry.ts"
  - "src/roadster-doors.ts"
  - "src/model-manifest*.ts"
  - "src/GarageCarPicker.vue"
  - "tests/car-catalog.test.js"
---

# Playable cars

## Check model preparation costs first (new and existing cars)

Before adding a car-specific path, trace sizing, airflow fitting and first door opening.
Reuse the shared implementation and remove wasted work while preserving the selected quality tier.

- **Sizing.** Use `measureShellBounds` with one reusable scratch vector. Skip retaining
  points and walking triangle edges when only dimensions are needed. Run the full
  `measureAirflowProfile` on the scaled model when fitting airflow after a model or LOD change.
- **Doors and glass.** Keep vertex attributes flat. Index the shell and each moving panel
  separately by vertex identity as in `panelGeometry`. Never weld by position alone.
  Coincident vertices can carry different UVs or normals at seams and hard edges.
- **Verify shared changes.** On both LODs of every affected car, compare scale, airflow
  and triangle order with all corner attributes expanded. Check matched Garage door poses
  and driving views under `performance.md` after confirming the intended model has loaded.
  Measure sizing and first-open CPU time separately and count both attribute and index bytes.
  Report steady-state FPS or power savings only with separate measurements.

Regression checks live in `tests/car-display-size.test.js`, `tests/airflow-adaptive-fit.test.js`,
`tests/roadster-doors.test.js` and `tests/front-hinged-doors.test.js`.

## Questions for the user

Check the request, source files and project decisions first. Ask only about unresolved
choices that affect the result. For delegated choices, record the decision and its basis.

- Which master and references define the car? Are modification and redistribution
  rights clear? Which silhouette, livery, factory finish and door motion must be preserved?
  Which details can change or be removed? Which side should guide symmetry?
- Is the wing fixed or adjustable? Is the roof fixed or retractable? Which Garage
  actions should carry into driving? Which exhausts fire for BOOST, NITRO and both?
- What stable ID should saves use? What names should players see in English and zh-TW?
- How does the player unlock it (free, Career stars, points or another existing reward)?
  Which threshold or currency and price apply? Is a test drive included, and for how long?
  Should access follow an existing temporary inventory or persist beyond its expiry?

## Required for every car

- [ ] Follow `3d-asset-pipeline.md` and `vehicle-lighting.md`. Preserve the original source,
  keep a reproducible Blender build and pin source, license, High and Low GLBs in the
  manifest. Compare proportions, paint, glass, trim and lights against the references
  in daylight and at night. Check Roadster display scale, tire contact and load fallback.
- [ ] Inspect broad curves under strip lights and in neutral gray before applying paint.
  Preserve body creases and intakes. Compare factory rim depth, spoke taper and fork
  position against side and oblique references. Keep brake calipers fixed as wheels turn.
- [ ] Register the car in `CARS`, its factory paint, both locales, a transparent 3× picker
  render and `GARAGE_LOADING_COLORS`. Render a 3× paint card for a new finish.
  Check the factory reset and preserve the selected finish on car changes. Verify preview, selection and equipped appearance
  across Garage, Inspect, Home, the starting grid and races. Warm the model before GO.
- [ ] Follow `garage-equipment.md` on both LODs. Fit steering and spin pivots, replaceable
  rims and rear and lift ports. Only show the wing switch for a working active wing.
  Preserve fixed wings. Preview, equip, swap and restore every shared
  paint, rim and effect category, including thrusters, airflow, launch flares, drift trails
  and NITRO trails. Drive, drift, BOOST, fire NITRO, FLY and land with shared physics,
  collisions and controls. Check effect origins throughout motion.
- [ ] Fit both doors to this body with moving handles, shut lines, hinges and a backed
  cabin. Inspect closed, intermediate and open poses in both directions for gaps,
  clipping or exposed hardware. Keep seams visible without high-contrast outlines.
  Exercise any movable roof and deck together with the doors and cockpit. Run `tests/garage-door-contract.test.js` and
  `tests/door-hardware-contract.test.js` on the packaged models.
- [ ] Enforce eligibility on selection, reload, cloud restore and race start. Preview
  and a saved selection grant no ownership. Follow `unlock-separation.md` and
  `acquisition-reveal.md`. Show the shared car reveal once per new grant, with reduced
  motion support and explicit equip. Exercise locked, trial and unlocked builds.
- [ ] For a purchase, compare existing offers in the same currency and earning rates.
  When using real prices, cite comparable items and show the conversion and rounding.
  Display the cost, balance and shortfall. Test cancellation, insufficient funds, a
  single successful debit and grant, retries, account changes and expiry where applicable.
- [ ] Follow `docs/regression-first-workflow.md`. Record RED and GREEN, cross-car and
  cross-track checks, `make verify`, performance and real WebGL evidence in `TODO.md`.
  Check both locales, keyboard and touch on desktop, tablet and phones in both orientations.
  Report physical-device coverage and exact-commit CI separately, including unverified gates.
