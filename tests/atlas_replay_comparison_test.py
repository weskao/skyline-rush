import importlib.util
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, main
from PIL import Image

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "build-track-atlas-comparison.py"
spec = importlib.util.spec_from_file_location("atlas_comparison", SCRIPT)
atlas = importlib.util.module_from_spec(spec)
spec.loader.exec_module(atlas)


class ReplayComparison(TestCase):
    choices = [100, 250, 500, 900]

    def setUp(self):
        self.temp = TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        profile = self.root / "cosmic"
        (profile / "detail-atlas").mkdir(parents=True)
        tiny = Image.new("RGB", (64, 40))
        for i in range(2, 6):
            tiny.save(profile / f"0{i}-original.webp")
        tiny.save(profile / "detail-atlas" / "sector-detail-board.webp")
        photos = []
        for p in self.choices:
            filename = f"cosmic-drive-{p}.png"
            tiny.save(self.root / filename)
            photos.append(dict(target=p, metres=p+.8, altitude=6 if p==250 else 0, file=filename))
        self.report = dict(id="cosmic", errors=[], quality="medium", view="portrait", motion="reduce",
                           drive=dict(finished=True, problems=[], distance=1000, collisions=0, falls=0,
                                      photos=photos))
        self.save()

    def save(self):
        (self.root / "cosmic.json").write_text(json.dumps(self.report))

    def test_completed_continuous_replay_shows_actual_mileage_and_flight(self):
        data = atlas.read_material("cosmic", self.root, self.root, replay_metres=self.choices)
        self.assertEqual([p.name for p in data[2]], [f"cosmic-drive-{m}.png" for m in self.choices])
        caption = atlas.station_caption(1, "03-low-gravity-flight", data[4][1])
        self.assertIn("0.251 km", caption)
        self.assertIn("6.0 m", caption)
        output = self.root / "replay.jpg"
        atlas.build("cosmic", data, "abcdef1", output)
        self.assertTrue(output.is_file())

    def test_preserves_the_existing_fixed_station_format(self):
        self.report["rows"] = [dict(station=i, mounted=True, target=m, sampleMetres=m-55)
                               for i, m in enumerate(self.choices)]
        self.save()
        for i in range(4):
            Image.new("RGB", (64, 40)).save(self.root / f"cosmic-{i}.png")
        data = atlas.read_material("cosmic", self.root, self.root)
        self.assertNotIn("replaySheet", data[3])
        self.assertIn("Camera 0.045 km", atlas.station_caption(0, "02-debris-weave", data[4][0]))

    def test_rejects_unsafe_ambiguous_or_unfinished_captures(self):
        for photo in [None, dict(target=250, metres=248, altitude=0, file="cosmic-drive-250.png"),
                      dict(target=250, metres=250, altitude=0, file="../wrong.png")]:
            original = self.report["drive"]["photos"]
            self.report["drive"]["photos"] = [p for p in original if p["target"]!=250] + ([] if photo is None else [photo])
            self.save()
            with self.assertRaisesRegex(ValueError, "250"):
                atlas.read_material("cosmic", self.root, self.root, replay_metres=self.choices)
            self.report["drive"]["photos"] = original
        self.report["drive"]["finished"] = False
        self.save()
        with self.assertRaisesRegex(ValueError, "completed continuous replay"):
            atlas.read_material("cosmic", self.root, self.root, replay_metres=self.choices)


if __name__ == "__main__":
    main()
