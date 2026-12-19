import { Float32BufferAttribute, Vector3, type Material, type Mesh, type Object3D } from 'three';

// Store the closed pose once. The door cutter interpolates mesh attributes, so stripes
// meet at the seam and travel with the doors even when the paint changes mid-inspection.
export function prepareSolarPosition(mesh: Mesh, root: Object3D): void {
  const geometry = mesh.geometry;
  if (geometry.hasAttribute('solarPosition')) return;
  const source = geometry.getAttribute('position');
  if (!source) return;
  mesh.updateMatrix();
  const frame = mesh.matrix.clone();
  for (let p = mesh.parent; p && p !== root; p = p.parent) {
    p.updateMatrix();
    frame.premultiply(p.matrix);
  }
  const position = new Float32BufferAttribute(source.count * 3, 3);
  const point = new Vector3();
  for (let i = 0; i < source.count; i++) {
    point.fromBufferAttribute(source, i).applyMatrix4(frame);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.setAttribute('solarPosition', position);
}

// Project the Solar's tapering bonnet stripe, double sill slash and sweeping rear
// haunch onto other shells. Their UVs and panel divisions differ from the Tripo atlas.
export function bindSolarStripes(material: Material, factory: string): void {
  const key = material.customProgramCacheKey();
  if (key.endsWith(':solar-stripes')) return;
  const previous = material.onBeforeCompile.bind(material);
  material.customProgramCacheKey = () => key + ':solar-stripes';
  material.onBeforeCompile = (shader, renderer) => {
    previous(shader, renderer);
    shader.vertexShader = 'attribute vec3 solarPosition; varying vec3 vSolar;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSolar = solarPosition;');
    shader.fragmentShader = 'varying vec3 vSolar;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      if (distance(diffuse, vec3(${factory})) < 0.001) {
        float x = abs(vSolar.x), y = vSolar.y, z = vSolar.z;
        float seam = x - (0.112 + 0.12 * smoothstep(-2.3, -0.55, z));
        float slash = y - 0.43 - 0.26 * z;
        float arch = y - 0.55 - 0.43 * (z - 0.58);
        float aa = max(0.002, fwidth(x) + fwidth(y) + 0.25 * fwidth(z));
        float solarStripe = max(-seam, 0.012 - abs(seam - 0.052));
        float sill = max(0.043 - abs(slash), 0.013 - abs(slash - 0.095));
        float nose = y - 0.24 - 0.58 * (z + 2.25);
        float fins = min(-1.38 - z, max(0.036 - abs(nose), 0.012 - abs(nose + 0.096)));
        float flank = max(max(sill, fins), max(0.27 - y, max(-arch, 0.014 - abs(arch - 0.055))));
        solarStripe = max(solarStripe, min(flank, x - 0.67));
        solarStripe = max(solarStripe, min(z - 1.22, x - 0.94 + 0.47 * (z - 1.22)));
        diffuseColor.rgb = mix(vec3(0.014, 0.016, 0.019), diffuseColor.rgb, smoothstep(-aa, aa, solarStripe));
      }`);
  };
  material.needsUpdate = true;
}
