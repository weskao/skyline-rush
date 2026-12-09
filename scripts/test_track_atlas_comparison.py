"""Optional Pillow contact-sheet checks, independent of WebGL."""
from pathlib import Path
from runpy import run_path
import unittest


class StationCaptionTest(unittest.TestCase):
    def test_audited_camera_chainage_is_not_the_target(self):
        caption = run_path(str(Path(__file__).with_name("build-track-atlas-comparison.py")))["station_caption"]
        self.assertEqual(
            caption(1, "03-broken-slab", {"target": 3485, "sampleMetres": 3430}),
            "2 • broken slab • 3.485 km target | Camera 3.430 km",
        )
        self.assertEqual(
            caption(0, "02-cliff-ledge", {"target": 85}),
            "1 • cliff ledge • 0.085 km target",
        )


if __name__ == "__main__":
    unittest.main()
