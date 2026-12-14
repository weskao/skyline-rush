"""Copy Harbor layout to an editable, approximate static High lantern preview."""
import sys
from pathlib import Path

import bpy

args = sys.argv[sys.argv.index("--") + 1:]
assert len(args) == 1, "supply the destination .blend after --"
target = Path(args[0]).resolve()
assert target.suffix == ".blend" and target != Path(bpy.data.filepath).resolve()
column = bpy.data.objects["Lighthouse Column"]
material, = column.data.materials
assert [obj.name for obj in bpy.data.objects if obj.type == "MESH"
        and material in obj.data.materials.values()] == [column.name]
assert not material.get("Harbor Lantern Preview"), "use the unpatched native layout"
meta_diffuse = tuple(material.diffuse_color)
assert [tuple(f(v.co[i] for v in column.data.vertices) for f in (min, max))
        for i in range(3)] == [(-3.0, 3.0), (-3.0, 3.0), (-16.0, 16.0)]

tree = material.node_tree
nodes, links = tree.nodes, tree.links
principled, = [n for n in nodes if n.type == "BSDF_PRINCIPLED"]
base = tuple(principled.inputs["Base Color"].default_value)
assert not principled.inputs["Base Color"].is_linked
assert not principled.inputs["Emission Color"].is_linked
frame = nodes.new("NodeFrame")
frame.name = "Harbor Lantern Preview"
frame.label = "Static High lantern · from Harbor runtime GLSL"
frame.location = (-1110, 180)

def node(kind, label, x, y):
    out = nodes.new(kind)
    out.label = label
    out.parent = frame
    out.location = (x, y)
    return out

def put(sock, value):
    if isinstance(value, bpy.types.NodeSocket):
        links.new(value, sock)
    else:
        sock.default_value = value

def math(op, a, b, label, x, y):
    n = node("ShaderNodeMath", label, x, y)
    n.operation = op
    put(n.inputs[0], a)
    put(n.inputs[1], b)
    return n.outputs[0]

def smooth(value, low, high, label, x, y):
    n = node("ShaderNodeMapRange", label, x, y)
    n.interpolation_type = "SMOOTHSTEP"
    n.clamp = True
    for name, v in (("Value",value),("From Min",low),("From Max",high)):
        put(n.inputs[name], v)
    return n.outputs["Result"]

def mix(factor, a, b, label, x, y):
    n = node("ShaderNodeMixRGB", label, x, y)
    put(n.inputs[0], factor)
    put(n.inputs[1], a)
    put(n.inputs[2], b)
    return n.outputs[0]

gen = node("ShaderNodeTexCoord", "Original cylinder generated coordinates", 0, 0)
coords = node("ShaderNodeSeparateXYZ", "Native basis: (Three X, −Z, Y)", 175, 0)
put(coords.inputs[0], gen.outputs["Generated"])
y = math("MULTIPLY_ADD", coords.outputs["Z"], 32, "GLSL local height", 360, 100)
y.node.inputs[2].default_value = -16
room = smooth(y, 11.0, 11.4, "Painted room sill", 565, 345)
bottom = smooth(y, 11.8, 12.05, "Start of glazing", 565, 90)
top = smooth(y, 15.45, 15.65, "End of glazing", 565, -170)
pane_top = math("SUBTRACT", 1, top, "Roof cutoff", 785, -170)
pane = math("MULTIPLY", bottom, pane_top, "Glazing band", 980, -25)

# Equal generated X/Y bounds of the verified cylinder cancel the scaling in atan2.
three_x = math("SUBTRACT", coords.outputs["X"], 0.5, "Three X", 360, -380)
three_z = math("SUBTRACT", 0.5, coords.outputs["Y"], "Three Z (axis flipped)", 360, -570)
bearing = math("ARCTAN2", three_z, three_x, "Runtime azimuth", 565, -465)
az = math("MULTIPLY_ADD", bearing, 1.9098593, "12 lantern panes", 785, -465)
az.node.inputs[2].default_value = 0.5
sector = math("FRACT", az, 0, "Sector", 980, -465)
remap = math("MULTIPLY_ADD", sector, 2, "Across pane", 1175, -465)
remap.node.inputs[2].default_value = -1
distance = math("ABSOLUTE", remap, 0, "Distance to pane middle", 1370, -465)
panel = math("SUBTRACT", 1, distance, "Centre bright, edges dark", 1565, -465)
mullion = smooth(panel, .11, .25, "Taper mullion edges", 1760, -465)
window = math("MULTIPLY", pane, mullion, "Effective glazing mask", 1975, -128)

shell_mix = math("MULTIPLY", room, .84, "Room tint amount", 785, 350)
shell = mix(shell_mix, base, (.11,.061,.035,1), "Warm dark sill", 980, 350)
glaze_mix = math("MULTIPLY", window, .87, "Glass tint amount", 2180, 185)
color = mix(glaze_mix, shell, (.66,.31,.079,1), "Glass / sill / stock shaft", 2375, 305)
emit = mix(window, (0,0,0,1), (.15,.056,.012,1), "Weak static self-lit panes", 2180, -100)
put(principled.inputs["Base Color"], color)
put(principled.inputs["Emission Color"], emit)
principled.inputs["Emission Strength"].default_value = 1
material["Harbor Lantern Preview"] = "Static detailed tier; approximate Blender lighting; runtime GLSL is authoritative."
assert tuple(material.diffuse_color) == meta_diffuse
bpy.ops.wm.save_as_mainfile(filepath=str(target), compress=True)
