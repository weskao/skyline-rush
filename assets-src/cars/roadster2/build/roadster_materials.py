"""Named materials for the Roadster 2 master. Names are the contract with the runtime:
*_paint is tinted per car by the Garage, *_light is driven as emissive by the brake light."""
import bpy

# name: (base colour rgb, metallic, roughness, extra)
_SPEC = {
    "roadster_paint": ((0.86, 0.87, 0.865), 0.10, 0.34, {"coat": 0.45, "coat_rough": 0.22}),  # it7: satin pearl white (photos 03, 06, 15)
    "roadster_glass": ((0.018, 0.020, 0.024), 0.0, 0.06, {"coat": 0.9, "coat_rough": 0.05, "cull": False}),  # smoked near-black
    "roadster_trim": ((0.012, 0.013, 0.015), 0.20, 0.35, {}),
    "roadster_carbon": ((0.030, 0.032, 0.036), 0.15, 0.42, {}),  # satin black lower skins
    "roadster_tire": ((0.06, 0.06, 0.07), 0.0, 0.80, {}),
    "roadster_rim": ((0.80, 0.81, 0.82), 0.55, 0.30, {}),
    "roadster_light": ((0.0, 0.0, 0.0), 0.0, 0.5, {"emit": (1.0, 0.03, 0.04), "emit_strength": 3.0}),
    "roadster_lamp": ((0.0, 0.0, 0.0), 0.0, 0.5, {"emit": (0.8, 0.9, 1.0), "emit_strength": 3.0}),
    "roadster_nozzle": ((0.48, 0.34, 0.20), 0.90, 0.30, {}),  # bronze rings (photo 01)
    "roadster_fan": ((0.165, 0.219, 0.254), 0.65, 0.45, {}),  # car-model.js fanMaterial #71818a (linear), metal .65, rough .45
    "roadster_fender_camera": ((0.006, 0.008, 0.010), 0.31, 0.42, {}),
    "roadster_fender_marker": ((0.174, 0.032, 0.041), 0.0, 0.50, {}),
}


def make_materials(spec=_SPEC):
    """spec: another car's table in the same shape (assets-src/cars/crimson-gt/build.py)."""
    out = {}
    for name, (rgb, metal, rough, extra) in spec.items():
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
        bsdf.inputs["Metallic"].default_value = metal
        bsdf.inputs["Roughness"].default_value = rough
        if "coat" in extra:
            bsdf.inputs["Coat Weight"].default_value = extra["coat"]
            bsdf.inputs["Coat Roughness"].default_value = extra["coat_rough"]
        if "emit" in extra:
            bsdf.inputs["Emission Color"].default_value = (*extra["emit"], 1.0)
            bsdf.inputs["Emission Strength"].default_value = extra["emit_strength"]
        if not extra.get("cull", True):
            mat.use_backface_culling = False
        if "alpha" in extra:   # exported as alphaMode BLEND (another car's see-through glass)
            bsdf.inputs["Alpha"].default_value = extra["alpha"]
        out[name] = mat
    return out
