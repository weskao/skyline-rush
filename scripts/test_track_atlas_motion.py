"""Regression checks for same-pose motion evidence, not gameplay fixtures."""
from importlib import import_module
import json
from pathlib import Path
import tempfile
import unittest
from PIL import Image

ANALYZER = "compare-track-atlas-motion"


class FixedMotionEvidenceTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.pairs = [self.capture(mode, clock) for mode in ("no-preference", "reduce") for clock in (0, 12)]

    def capture(self, mode, clock):
        where = self.root / f"{mode}-{clock}"
        where.mkdir()
        def pose(m):
            return {"metres": m, "quality":"high", "camera":"chase", "lane":0, "altitude":0, "glError":0,
                    "wheels":{"wheels":4,"surfaces":3,"hits":[]},
                    "depth":{"expected":31,"visible":31,"missing":0},
                    **({"runoutMetres":77,"runoutPositionError":0} if m == 16040 else {})}
        payload = {"id":"volcanic-crown","viewport":{"width":4,"height":2},"quality":"high",
                   "lane":0,"altitude":0,"camera":"chase","motion":mode,"depthMethod":"direct",
                   "timeOffset":0,"absoluteTime":clock,"deviceScaleFactor":1,"runout":True,
                   "poses":[pose(1170),pose(16040)],"errors":[]}
        (where / "fixed-poses.json").write_text(json.dumps(payload))
        for m in (1170, 16040):
            im = Image.new("RGB", (4, 2), "#000000")
            if m == 1170 and mode == "no-preference" and clock == 12:
                im.putpixel((0, 0), (0, 0, 12))
                im.putpixel((2, 1), (4, 0, 0))
            im.save(where / f"volcanic-crown-{m}.png")
        return where

    def update_last(self, fn):
        path = self.pairs[-1] / "fixed-poses.json"
        raw = json.loads(path.read_text())
        fn(raw)
        path.write_text(json.dumps(raw))

    def report(self):
        try:
            analyzer = import_module(ANALYZER)
        except ModuleNotFoundError as exc:
            if exc.name != ANALYZER:
                raise
            self.fail("The same-pose motion analysis command is missing")
        return analyzer.compare(*self.pairs, threshold=5)

    def test_reports_normal_deltas_and_labeled_static_after_finish(self):
        result = self.report()
        first, after_finish = result["poses"]
        self.assertEqual(result["clock"], {"type":"absoluteTime", "seconds":[0, 12]})
        self.assertEqual(result["source"], "fixed-pose-render")
        self.assertEqual(first["normal"], {"any":2, "strong":1, "upperStrong":1})
        self.assertEqual(first["reduced"], {"any":0, "strong":0, "upperStrong":0})
        self.assertEqual(after_finish["runoutMetres"], 77)
        self.assertEqual(after_finish["normal"]["any"], 0)

    def test_refuses_mismatched_camera_or_clock(self):
        self.update_last(lambda d: d.update({"orbitDegrees":32}))
        with self.assertRaisesRegex(ValueError, "camera|orbitDegrees"):
            self.report()
        self.update_last(lambda d: (d.pop("orbitDegrees"),d.update({"absoluteTime":13})))
        with self.assertRaisesRegex(ValueError, "clock"):
            self.report()

    def test_refuses_new_wheel_errors_or_missing_pose(self):
        self.update_last(lambda d: d["poses"][0]["wheels"]["hits"].append({"wheel":2}))
        with self.assertRaisesRegex(ValueError, "wheel"):
            self.report()
        self.update_last(lambda d: d["poses"].pop(0))
        with self.assertRaisesRegex(ValueError, "metres"):
            self.report()

    def test_does_not_hide_a_real_reduced_motion_delta(self):
        image = self.pairs[-1] / "volcanic-crown-1170.png"
        im = Image.new("RGB",(4,2),"#000000")
        im.putpixel((2, 0),(1,0,0))
        im.save(image)
        result = self.report()
        self.assertFalse(result["reducedPixelIdentical"])
        self.assertEqual(result["poses"][0]["reduced"]["any"],1)


if __name__ == "__main__":
    unittest.main()
