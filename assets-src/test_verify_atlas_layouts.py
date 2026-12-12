"""Contract tests for the optional exact-runtime Blender runner."""
from pathlib import Path
from runpy import run_path
from tempfile import TemporaryDirectory
import unittest

F = run_path(str(Path(__file__).with_name("verify-track-atlas-layouts.py")))


class NativeAtlasCommands(unittest.TestCase):
    def test_order_and_input_archive_are_deterministic(self):
        with TemporaryDirectory() as folder:
            home=Path(folder)
            route=home/"track-atlas-canyon"
            route.mkdir()
            for name in ("verify-runtime-z.py","verify-runtime-a.py","verify-basic.py","build-runtime.py"):
                (route/name).touch()
            f=F["runtime_commands"]
            rows=list(f("custom-blender","canyon",home))
            self.assertEqual([name for name,_ in rows],["verify-runtime-a","verify-runtime-z"])
            for name,cmd in rows:
                self.assertEqual(cmd,["custom-blender","-b",str(route/"canyon-route-layout.blend"),
                                     "-t","2","--python-exit-code","1","-P",str(route/(name+".py"))])
            self.assertEqual(list(f("blender","coastal",home)),[])

    def test_layout_structure_command_keeps_the_previous_route_argument(self):
        cmd=F["command"]("blender","monsoon-ruins")
        self.assertEqual(cmd[-2:],["--","monsoon-ruins"])
        self.assertTrue(cmd[-3].endswith("verify-measured-layout.py"))


if __name__=="__main__":
    unittest.main()
