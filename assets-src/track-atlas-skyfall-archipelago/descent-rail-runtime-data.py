"""Extract the same streamed rail position, winding and vertex paint as the race."""
import json
from pathlib import Path
from subprocess import run

HERE = Path(__file__).resolve().parent
CODE = """
import { Color, Group, MeshStandardMaterial } from 'three';
import { addSkyfallOuterRail } from './src/courses/skyfall-descent-rail.ts';
const material = new MeshStandardMaterial();
const rows = [];
const edge=process.argv[1], ids=JSON.parse(process.argv[2]);
for (const id of ids) {
  const group = new Group();
  addSkyfallOuterRail(group,edge,id*420,(id+1)*420,material);
  if (group.children.length!==1) throw Error('One opaque rail per planned chunk');
  const g=group.children[0].geometry, v=g.attributes.position, c=g.attributes.color, tint=new Color();
  const parts=[];
  for(let i=0;i<c.count;i++)parts.push(tint.setRGB(c.getX(i),c.getY(i),c.getZ(i)).getHexString());
  rows.push({id,p:[...v.array],c:[...c.array],f:[...g.index.array],parts});
  g.dispose();
}
material.dispose();
console.log(JSON.stringify(rows));
"""


def read_outer_rail(edge):
    sections = {"approach": [0,3,4], "descent": [2,3]}[edge]
    return json.loads(run(["node", "--input-type=module", "-e", CODE, edge, json.dumps(sections)],
                          cwd=HERE.parent.parent, check=True, capture_output=True, text=True).stdout)
