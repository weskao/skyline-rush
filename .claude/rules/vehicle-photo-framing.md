---
paths:
  - "src/garage-camera.ts"
  - "src/garage-studio*"
  - "src/garage-ui.ts"
  - "src/car-bounds.ts"
  - "src/acquisition-car-*.ts"
  - "src/showcase-framing.ts"
  - "src/home-showcase-camera.ts"
  - "src/upcoming-showcase.ts"
  - "src/release-notes*.ts"
  - "scripts/record-whats-new*"
  - "public/whats-new/**"
  - "public/feature-assets/garage-public/car-picker/**"
  - "assets-src/cars/*/card/**"
  - "docs/release-announcements.md"
  - "tests/garage-studio*"
  - "tests/garage-camera*"
  - "tests/*announcements*"
---

# Whole-vehicle photo framing

For Garage, Studio, vehicle reveals and announcement stills presented as a whole-car view,
center the **projected vehicle** horizontally and vertically, not the UI panel, turntable or
camera target. Use the actual rendered model and take the photo from a framing that keeps
the complete nose, tail, roof, wheels, and any open doors or wings inside the final image.
Leave clear space at every edge: aim for at least 6% in the authored crop, then verify the
thumbnail, enlarged view, and desktop and phone crops. Reposition or pull back the camera
instead of stretching the image or cutting off the car. Explicit wheel, cabin and part-detail
shots may crop by design; they never replace the full-car lead image.
