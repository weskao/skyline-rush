"""Build the editable Tokyo scenery kit. Export and optimize with scripts/assets."""

from pathlib import Path
from runpy import run_path
import sys

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from neighborhood import frontage
from kit_geometry import Piece, delivery_materials
from kit_pieces import barrier, crane, facade, service_hall
from rail_viaduct import rail_span, rail_span_detail, rail_span_lights, rail_span_portal, train
from street_furniture import (
    crossing_signal, rail_bed, road_arrow, sidewalk_guard, station_bicycle_rack, station_bicycle_shed, street_planter, street_tree, vending, viaduct,
    work_site_fence, work_site_props,
)
from tower import tower


def street_lamp(piece):
    # Single-batch metalwork and one amber lens, shared at every kerb.
    piece.tier(0, (.46, .46), .24, .06, "888780")
    piece.cylinder(0, 0, .24, .155, .84, "495456", top=.13)
    piece.cylinder(0, 0, 1.08, .126, 5.66, "747e7c", top=.079)
    piece.beam((0, 0, 6.68), (.42, 0, 7.13), .13, "727d7a")
    piece.beam((.41, 0, 7.13), (1.48, 0, 7.24), .12, "727d7a")
    piece.tier(7.13, (.81, .38), .15, .1, "4e5b5b", top_size=(.69, .32), at=(1.65, 0))
    piece.tier(7.085, (.63, .29), .045, .08, "f4dba4", at=(1.65, 0), light=2)
    piece.box((0, -.134, 1.15), (.124, .036, .31), "505858")
    piece.box((0, -.106, 3.37), (.25, .04, .68), "263e4b")
    for z, width in ((3.59, .18), (3.48, .11), (3.42, .14)):
        piece.box((0, -.131, z), (width, .012, .025), "cdc6ac")


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Tokyo Afterdark | export kit"
    scene.unit_settings.system = "METRIC"
    palette = delivery_materials()
    output = bpy.data.collections.new("EXPORT")
    scene.collection.children.link(output)
    builders = {
        "house_gable": lambda p: frontage(p, "gable"),
        "house_hip": lambda p: frontage(p, "hip"),
        "noren_shop": lambda p: frontage(p, "shop"),
        "house_gable_medium": lambda p: frontage(p, "gable", medium=True),
        "house_hip_medium": lambda p: frontage(p, "hip", medium=True),
        "noren_shop_medium": lambda p: frontage(p, "shop", medium=True),
        "crossing_podium": lambda p: facade(p, "podium"),
        "crossing_signal": crossing_signal,
        "sidewalk_guard": sidewalk_guard,
        "street_planter": street_planter,
        "work_site_fence": work_site_fence,
        "work_site_props": work_site_props,
        "station_bicycle_rack": station_bicycle_rack,
        "station_bicycle_shed": station_bicycle_shed,
        "retail_corner": lambda p: facade(p, "corner"),
        "office_mid": lambda p: facade(p, "mid"),
        "office_tall": lambda p: facade(p, "tall"),
        "tower": tower,
        "tower_far": lambda p: tower(p, far=True),
        "rail_span": rail_span,
        "rail_span_detail": rail_span_detail,
        "rail_span_lights": rail_span_lights,
        "rail_span_portal": rail_span_portal,
        "commuter_car": lambda p: train(p, high=True),
        "commuter_car_medium": train,
        "street_rail_bed": rail_bed,
        "street_vending": vending,
        "street_lamp": street_lamp,
        "street_viaduct": viaduct,
        "street_tree": street_tree,
        "work_crane": crane,
        "work_barrier": barrier,
        "service_hall": service_hall,
        "crossing_podium_medium": lambda p: facade(p, "podium", medium=True),
        "retail_corner_medium": lambda p: facade(p, "corner", medium=True),
        "office_mid_medium": lambda p: facade(p, "mid", medium=True),
        "office_tall_medium": lambda p: facade(p, "tall", medium=True),
        "work_barrier_medium": lambda p: barrier(p, medium=True),
        "road_arrow": road_arrow,
    }
    for name, make in builders.items():
        piece = Piece(name, palette, cull=True)
        make(piece)
        obj = piece.save(output)
        obj.data.calc_loop_triangles()
        assert obj.data.loop_triangles and all(vertex.co.z >= -.5 for vertex in obj.data.vertices), name
        print(name, len(obj.data.loop_triangles))
    station = run_path(str(HERE.parent / "tokyo-station-street" / "build.py"))
    station_materials = station["station_palette"](palette)
    for name, make in station["BUILDERS"].items():
        piece = Piece(name, station_materials)
        make(piece)
        obj = piece.save(output)
        print(name, station["validate"](obj.data))
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / "tokyo-afterdark.blend"))


if __name__ == "__main__":
    build()
