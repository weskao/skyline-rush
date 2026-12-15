"""Static Blender preview of the runtime rack-facing stone courses."""


def assign_stations(mesh, pairs):
    attr = mesh.attributes.new("AtlasRackStation", "FLOAT", "POINT")
    for idx, station in pairs:
        assert idx < len(mesh.vertices) and 3182 <= station <= 4922
        attr.data[idx].value = station


def install_preview(material):
    tree = material.node_tree
    nodes, links = tree.nodes, tree.links
    shader = nodes.get("Principled BSDF")
    original, = shader.inputs["Base Color"].links
    palette = original.from_socket
    attr = nodes.new("ShaderNodeAttribute")
    attr.attribute_name = "AtlasRackStation"
    coords = nodes.new("ShaderNodeSeparateXYZ")
    links.new(nodes.new("ShaderNodeNewGeometry").outputs["Position"], coords.inputs[0])

    def math(op, a, b=0):
        node = nodes.new("ShaderNodeMath")
        node.operation = op
        for i, val in enumerate((a, b)):
            if isinstance(val, (float, int)):
                node.inputs[i].default_value = val
            else:
                links.new(val, node.inputs[i])
        return node.outputs[0]

    station = attr.outputs["Fac"]
    y = math("DIVIDE", coords.outputs["Z"], .82)
    row = math("FLOOR", y)
    stagger = math("MULTIPLY", math("MODULO", row, 2), .5)
    u = math("ADD", math("DIVIDE", math("SUBTRACT", station, 2), 1.90), stagger)

    def joint(pos, width):
        return math("LESS_THAN", math("ABSOLUTE", math("SUBTRACT",
            math("FRACT", math("ADD", pos, .5)), .5)), width)

    hatch = math("MAXIMUM", joint(y,.020), joint(u,.023))
    h = math("ADD", math("MULTIPLY", math("FLOOR",u), .06711056),
             math("MULTIPLY", row, .00583715))
    shade = math("FRACT", math("MULTIPLY", math("FRACT", h), 52.9829189))
    random_grade = math("MULTIPLY", math("SUBTRACT", shade, .5), .145)
    gain = math("SUBTRACT", math("ADD", 1, random_grade), math("MULTIPLY", .37, hatch))
    multiply = nodes.new("ShaderNodeMixRGB")
    multiply.label = "Alpine rack fascia · static stone courses"
    multiply.blend_type = "MULTIPLY"
    links.new(math("GREATER_THAN", station, 1.5), multiply.inputs[0])
    links.new(palette, multiply.inputs[1])
    links.new(gain, multiply.inputs[2])
    links.remove(original)
    links.new(multiply.outputs[0], shader.inputs["Base Color"])
