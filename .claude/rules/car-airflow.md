---
paths:
  - "src/airflow-*"
  - "src/aero-*.js"
  - "src/world.js"
  - "src/garage-model*.ts"
  - "src/garage-stage.ts"
  - "src/garage-skin*.ts"
  - "src/upcoming-showcase.ts"
  - "src/car-catalog.ts"
  - "src/*-hardtop.ts"
  - "src/*-doors.ts"
  - "public/models/cars/**"
  - "assets-src/cars/**"
  - "tests/*airflow*"
  - "tests/aero-vfx.test.js"
---

# Car airflow effects (all cars)

Every airflow effect fits the shown car's real shape automatically: the car-local streamlines
with each Garage airflow style (Standard, Slipstream, Vortex, Prism), the underbody pressure
zone, the rear wake, the dash ribbon and the roll wake. This is a project-wide invariant for
existing and future cars.

- **One shared path, no per-car numbers.** `measureAirflowProfile` measures the shell and
  `streamGeometry` / `airflowFrame` (`src/airflow-geometry.ts`) derive every position, size and
  motion scale from it; `fitAirflow(model)` (`src/aero-vfx.js`) applies the fit. Never add a
  car-ID branch, offset or scale to fit one car; fix the shared measurement instead, so a new
  car is correct by construction.
- **Follow the shape, not the bounding box.** Each stream rides the surface it passes: a roof
  lane at the height of the body under that lane, a flank line at the body's width at that
  line's height, held off the painted shell by `CLEARANCE`. A narrow cabin on a wide body, a
  tall wing or a short tail must not lift or push out the streams beside it. Streams never
  enter the body, the wheels or the ground, and the skin motion band stays narrow next to it.
- **Flowing lines, not the measuring grid.** The measured cells step from one to the next; a stream drawn straight
  through them zigzags. Every measured line goes through `envelope` / `ease` in `src/airflow-geometry.ts`, and the
  bend limits in `tests/airflow-car-fit.test.js` hold for every car, LOD and roof pose.
- **Measure the visible neutral shell.** Fit once per model or LOD change, on the authored
  neutral pose with closed doors; body riders (`followsBody`) are excluded. A body change that
  persists while driving (a retractable roof stowed for the race) refits when it settles, and
  while it moves the fit keeps the envelope that clears both poses. A temporary Garage preview,
  such as an open door, does not refit.
- **One parked travel speed.** Racing streams follow the car (`airflowTravelSpeed`, `src/aero-vfx.js`).
  Every parked showcase (Garage with or without 展示間, Studio, Home and upcoming-track stages)
  runs the Garage's non-showroom rate: the race formula at standstill with
  `SHOWCASE_AIRFLOW_STRENGTH`. A stage's stand-in driver speed or sprint tier never changes it.
- **Cheap by construction.** Measurement, raycasts and geometry builds are event-driven, never
  per frame; the streams stay one merged draw and the wake keeps its pooled buffers. Keep the
  selected quality, density and Comfort / Reduced Motion behaviour.
- **Check every effect on every car.** A change to any airflow effect, or a new or re-exported
  car, runs the shared fit test against every packaged car GLB and LOD (gap to the real surface,
  no penetration, every airflow style's motion envelope, wake and ribbon behind the measured
  tail). Then inspect real WebGL captures of each car with each airflow style in Garage Studio
  and a race, on desktop and in both phone orientations. Report any car or style you could not
  check.
