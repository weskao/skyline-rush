from mathutils import Vector

import bmesh
import bpy


def bounds(model):
    mesh = model.data
    used = {index for face in mesh.polygons for index in face.vertices}
    axes = list(zip(*(mesh.vertices[index].co for index in used)))
    return Vector(map(min, axes)), Vector(map(max, axes))


def decimate(model, triangles):
    bpy.context.view_layer.objects.active = model
    model.data.calc_loop_triangles()
    modifier = model.modifiers.new("Roadside silhouette", "DECIMATE")
    modifier.ratio = triangles / len(model.data.loop_triangles)
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    model.data.validate(clean_customdata=False)
    model.data.calc_loop_triangles()
    return len(model.data.loop_triangles)


def keep_front_house(mesh):
    topology = bmesh.new()
    topology.from_mesh(mesh)
    unseen = set(topology.verts)
    largest = []
    while unseen:
        component = [unseen.pop()]
        for vertex in component:
            for edge in vertex.link_edges:
                neighbour = edge.other_vert(vertex)
                if neighbour in unseen:
                    unseen.remove(neighbour)
                    component.append(neighbour)
        if len(component) > len(largest):
            largest = component
    keep = set(largest)
    bmesh.ops.delete(topology, geom=[vertex for vertex in topology.verts if vertex not in keep], context="VERTS")
    topology.to_mesh(mesh)
    topology.free()


def make_medium(house, output):
    medium = house.copy()
    medium.data = house.data.copy()
    medium.name = "home_japanese_medium"
    output.objects.link(medium)
    triangles = decimate(medium, 720)
    assert medium.data.uv_layers and 0 < triangles <= 800, triangles
    low, high = bounds(house)
    lod_low, lod_high = bounds(medium)
    lod_scale = Vector((high[axis] - low[axis]) / (lod_high[axis] - lod_low[axis]) for axis in range(3))
    for vertex in medium.data.vertices:
        vertex.co = (vertex.co - lod_low) * lod_scale + low
    return medium


def bake_color(source, house):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 1
    bpy.context.view_layer.objects.active = house
    bpy.ops.object.select_all(action="DESELECT")
    house.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(island_margin=.008)
    bpy.ops.object.mode_set(mode="OBJECT")

    material = bpy.data.materials.new("Japanese house plaster and tile")
    material.use_nodes = True
    shader = next(node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    shader.inputs["Roughness"].default_value = .85
    color = material.node_tree.nodes.new("ShaderNodeTexImage")
    color.image = bpy.data.images.new("Japanese house base colour", 512, 512, alpha=False)
    material.node_tree.nodes.active = color
    house.data.materials.clear()
    house.data.materials.append(material)

    source_nodes = source.data.materials[0].node_tree
    source_shader = next(node for node in source_nodes.nodes if node.type == "BSDF_PRINCIPLED")
    source_color = source_shader.inputs["Base Color"].links[0].from_socket
    source_output = next(node for node in source_nodes.nodes if node.type == "OUTPUT_MATERIAL")
    emission = source_nodes.nodes.new("ShaderNodeEmission")
    source_nodes.links.new(source_color, emission.inputs["Color"])
    source_nodes.links.new(emission.outputs["Emission"], source_output.inputs["Surface"])
    source.select_set(True)
    bpy.ops.object.bake(type="EMIT", use_selected_to_active=True, cage_extrusion=.012, max_ray_distance=.04, margin=4)
    color.image.pack()
    material.node_tree.links.new(color.outputs["Color"], shader.inputs["Base Color"])


def japanese_house(output, reference):
    with bpy.data.libraries.load(str(reference), link=False) as (source, imported):
        assert len(source.objects) == 1, source.objects
        imported.objects = source.objects
    scan, = imported.objects
    output.objects.link(scan)
    house = scan.copy()
    house.data = scan.data.copy()
    house.name = "home_japanese"
    output.objects.link(house)
    bpy.context.view_layer.objects.active = house
    house.data.remesh_voxel_size = .004
    bpy.ops.object.voxel_remesh()
    keep_front_house(house.data)
    low, high = bounds(house)
    assert low.x < -.35 and low.z > .30 and high.z > .62 and high.x < .10, (low, high)
    triangles = decimate(house, 2_200)
    assert 0 < triangles <= 2_200, triangles
    bake_color(scan, house)
    bpy.data.objects.remove(scan, do_unlink=True)
    low, high = bounds(house)
    origin = (low + high) / 2
    origin.z = low.z
    width_scale = 8.8 / (high.x - low.x)
    scale = Vector((width_scale, 7.8 / (high.y - low.y), width_scale))
    for vertex in house.data.vertices:
        vertex.co = (vertex.co - origin) * scale

    for model in (house, make_medium(house, output)):
        print(model.name, len(model.data.loop_triangles), bounds(model))
