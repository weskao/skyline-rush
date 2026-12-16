import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Vector3 } from 'three';

/** Shared procedural bay segment. Knobs: width, height and wall radius.
 * Variant nodes: steel-shell and practical-lights. Used by Garage Inspect only. */
export function createGarageInspectionBay(width = 27, height = 8.2, radius = 14.6) {
  const root = new Group(), cube = new BoxGeometry();
  const metal = new MeshStandardMaterial({ color: 0xffffff, metalness: .43, roughness: .61 });
  const light = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const activeWalls: Group[] = [];
  const matrix = new Matrix4(), tint = new Color();
  type Bar = [number, number, number, number, number, number, number];
  const steel: Bar[] = [
    [0, height / 2, 0, width, height, .43, 0x23333e],
    [0, .45, -.26, width, .9, .12, 0x111c23],
    [0, height - .33, -.29, width, .58, .32, 0x344956],
    [0, 2.86, -.38, 6.9, 5.1, .33, 0x283d49],
    [-8.7, .79, -.72, 5.15, 1.6, 1, 0x152a37],
    [8.7, .79, -.72, 5.15, 1.6, 1, 0x152a37],
  ];
  for (let i = -2; i <= 2; i++) {
    steel.push([i * width / 5, height / 2, -.39, .22, height, .34, 0x435560]);
  }
  for (let i = 0; i < 8; i++) steel.push([0, .65 + i * .58, -.57, 6.64, .075, .08, 0x586973]);
  for (const sign of [-1, 1]) for (let i = 0; i < 3; i++) {
    steel.push([sign * 8.7, .38 + i * .41, -1.24, 4.25, .053, .08, 0x6e8691]);
  }
  const emitters: Bar[] = [
    [-6.8, height-.83, -1.75, 4.3, .18, 1.1, 0xd5efff],
    [6.8, height-.83, -1.75, 4.3, .18, 1.1, 0xd5efff],
    [-3.62, 2.6, -.62, .071, 3.05, .07, 0xf4a05d],
    [3.62, 2.6, -.62, .071, 3.05, .07, 0xf4a05d],
    [-8.6, 1.72, -1.24, 3.7, .054, .07, 0x7cc6df],
    [8.6, 1.72, -1.24, 3.7, .054, .07, 0x7cc6df],
  ];
  function barBatch(rows: Bar[], material: typeof metal | typeof light, name: string) {
    const mesh = new InstancedMesh(cube, material, rows.length);
    mesh.name = name;
    rows.forEach(([x, y, z, w, h, d, color], i) => {
      mesh.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z));
      mesh.setColorAt(i, tint.setHex(color));
    });
    mesh.computeBoundingSphere();
    return mesh;
  }
  const inward = new Vector3();
  for (let i = 0; i < 4; i++) {
    const side = new Group(), angle = i * Math.PI / 2;
    side.rotation.y = angle;
    inward.set(0, 0, radius).applyAxisAngle(new Vector3(0,1,0), angle);
    side.position.copy(inward);
    side.add(barBatch(steel, metal, 'steel-shell'), barBatch(emitters, light, 'practical-lights'));
    activeWalls.push(side);
    root.add(side);
  }
  root.name = 'inspection-workshop';
  root.visible = false;
  return {
    root,
    show(visible: boolean, yaw: number) {
      root.visible = visible;
      if (!visible) return;
      const x = Math.sin(yaw), z = Math.cos(yaw);
      // Draw behind the vehicle rather than putting a solid wall in front of
      // the orbit camera when the driver zooms out or circles the turntable.
      for (const side of activeWalls) side.visible = side.position.x * x + side.position.z * z < -radius * .12;
    },
    dispose() {
      for (const side of activeWalls) for (const batch of side.children) (batch as InstancedMesh).dispose();
      cube.dispose(); metal.dispose(); light.dispose(); root.removeFromParent(); root.clear();
    },
  };
}
