"""Fit the reference-board canopy and nose to the editable Roadster review."""

import json
import math
import runpy
from pathlib import Path
import subprocess
import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform

from roadster_body import body_verts
from roadster_geom import part, to_blender, weld_smooth
from roadster_parts import painted_body, wheel_wells


def remove_object(obj):
    mesh = obj.data
    bpy.data.objects.remove(obj, do_unlink=True)
    if mesh.users == 0:
        bpy.data.meshes.remove(mesh)


def smooth_painted_flanks(sections):
    # Cut faces and door splits must not bend highlights on the original loft.
    loft = bpy.data.meshes.new("Uncut Roadster normal source")
    vertices, faces = body_verts()
    loft.from_pydata([to_blender(v) for v in vertices], [], [face[::-1] for face in faces])
    loft.update()
    loft.calc_loop_triangles()
    points = [v.co.copy() for v in loft.vertices]
    normals = [v.normal.copy() for v in loft.vertices]
    triangles = [tuple(tri.vertices) for tri in loft.loop_triangles]
    bvh = BVHTree.FromPolygons(points, triangles, all_triangles=True)
    bpy.data.meshes.remove(loft)

    for section in sections:
        mesh = section.data
        offset = section.parent.location if section.parent else Vector((0, 0, 0))
        painted_normals = {}
        for v in mesh.vertices:
            point = v.co + offset
            nearest, _, tri, _ = bvh.find_nearest(point, .005)
            if nearest is not None:
                ids = triangles[tri]
                painted_normals[v.index] = barycentric_transform(
                    nearest, *(points[i] for i in ids), *(normals[i] for i in ids),
                ).normalized()
        result = [(0, 0, 0)] * len(mesh.loops)
        for face in mesh.polygons:
            for i in face.loop_indices:
                normal = painted_normals.get(mesh.loops[i].vertex_index)
                if normal is not None and normal.dot(face.normal) > .72:
                    result[i] = normal
        mesh.normals_split_custom_set(result)


def fit_review_form(collection):
    exporter = Path(__file__).resolve().parents[1] / "export-door-overlay.mjs"
    data = json.loads(subprocess.check_output(["node", str(exporter), "--exterior"]))
    body = collection.objects["body"]
    glass = collection.objects["glass_canopy"]
    lamp = collection.objects["headlamp"]
    splitter = collection.objects["splitter"]
    paint = body.data.materials[0]
    finish = Path(__file__).resolve().parents[1] / "finish-photo-body.py"
    runpy.run_path(str(finish))["apply_finish_to_blender"](bpy.data.materials)
    wells = collection.objects["wheel_wells"]
    well_material = wells.data.materials[0]
    remove_object(body)
    remove_object(wells)
    body = painted_body(collection, paint)
    body.data.set_sharp_from_angle(angle=math.radians(53))
    smooth_painted_flanks([body])
    part("wheel_wells", collection, *wheel_wells(), well_material)
    satin = splitter.data.materials[0]
    trim = collection.objects["lamp_pockets"]
    dark = trim.data.materials[0]
    glazed = glass.data.materials[0]
    white = lamp.data.materials[0]
    shader = white.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (.88, .9, .92, 1)
    shader.inputs["Emission Color"].default_value = (.92, .95, 1, 1)
    shader.inputs["Emission Strength"].default_value = 1.3

    for obj in list(collection.objects):
        if obj in (glass, lamp, splitter) or obj.name.startswith(("review_headlamp_", "review_nose_fascia")):
            remove_object(obj)
    for name in ("glass_surround", "Roadster painted canopy frame"):
        if obj := bpy.data.objects.get(name):
            remove_object(obj)
    topology = bmesh.new()
    topology.from_mesh(trim.data)
    bmesh.ops.delete(topology, geom=[v for v in topology.verts if v.co.y > 2.3], context="VERTS")
    topology.to_mesh(trim.data)
    topology.free()

    def surface(name, mesh, material):
        return part(name, collection, mesh["verts"], mesh["faces"], material)

    surface("glass_canopy", data["canopy"], glazed)
    rails = surface("Roadster painted canopy frame", data["rails"], paint)
    weld_smooth(rails.data)
    for key, name, material in (
        ("blade", "headlamp", white),
        ("upperLip", "Roadster upper light surround", dark),
        ("lowerLip", "Roadster lower light surround", dark),
        ("fascia", "Roadster nose fascia", satin),
        ("intake", "Roadster recessed front intake", dark),
        ("splitter", "splitter", satin),
    ):
        surface(name, data["front"][key], material)
