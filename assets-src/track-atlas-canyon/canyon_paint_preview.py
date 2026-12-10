"""Mirror the game's paired centre markings onto the existing Canyon asphalt UVs."""


def paint_canyon_centrelines(material):
    graph = material.node_tree
    nodes, links = graph.nodes, graph.links
    if nodes.get("Double yellow paint"):
        return

    def math_node(label, operation, at, signal, value=0):
        node = nodes.new("ShaderNodeMath")
        node.name = node.label = label
        node.operation, node.location = operation, at
        links.new(signal, node.inputs[0])
        node.inputs[1].default_value = value
        return node.outputs[0]

    # The shared road is 24 m wide; line centres are ±24 cm and each
    # strip is 19 cm wide. Existing material UVs end at both broken edges.
    centre = nodes["Centre the road"].outputs[0]
    across = math_node("Mirror the paint", "ABSOLUTE", (150, -260), centre)
    line = math_node("Centreline pair · 48 cm apart", "SUBTRACT", (340, -260), across, .24 / 24)
    width = math_node("Distance to either stripe", "ABSOLUTE", (530, -260), line)
    mask = math_node("Paint width · 19 cm", "LESS_THAN", (720, -260), width, .095 / 24)

    finish = nodes.new("ShaderNodeMixRGB")
    finish.name = finish.label = "Double yellow paint"
    finish.location = (1110, 120)
    links.new(mask, finish.inputs[0])
    links.new(nodes["Dry asphalt and rubber"].outputs[0], finish.inputs[1])
    finish.inputs[2].default_value = (.63, .36, .07, 1)
    nodes["Principled BSDF"].location = (1350, 120)
    nodes["Material Output"].location = (1710, 120)
    links.new(finish.outputs[0], nodes["Principled BSDF"].inputs["Base Color"])
