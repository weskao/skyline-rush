import { Color, Mesh, ShaderMaterial, type BufferGeometry, type Object3D } from 'three';
import { createGarageShimmerGeometry } from './garage-shimmer-car-data.ts';

type Host = { car: Object3D };
const HIDDEN_LAYER = 31;
const colors: Record<string, number> = { roadster2: 0x7d9aa7, 'crimson-gt': 0xad7979, 'riftfin-t2': 0x898bad, 'cyan-widebody-gt': 0x73aab8 };

// One opaque, depth-tested mesh, parented to the same actor as the eventual GLB.
const vertexShader = /* glsl */ `
  varying vec3 localPoint;
  varying vec3 viewNormal;
  varying vec3 viewRay;
  void main() {
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    localPoint = position;
    viewNormal = normalize(normalMatrix * normal);
    viewRay = normalize(-p.xyz);
    gl_Position = projectionMatrix * p;
  }
`;
const fragmentShader = /* glsl */ `
  uniform vec3 tint;
  uniform float time;
  uniform float flowEnabled;
  varying vec3 localPoint;
  varying vec3 viewNormal;
  varying vec3 viewRay;
  void main() {
    vec3 n = normalize(viewNormal);
    float rim = pow(1.0 - abs(dot(n, normalize(viewRay))), 2.3);
    float face = max(dot(n, normalize(vec3(-.28, .77, .55))), 0.0);
    float along = localPoint.z * .74 + localPoint.y * .38 + localPoint.x * .23;
    float band = mix(-2.9, 2.9, fract((time + .20) / 1.60));
    float delta = (along - band) * 1.6;
    float streak = exp(-delta * delta) * flowEnabled;
    vec3 rgb = vec3(.016, .023, .032) + tint * (.12 + .16 * face + .23 * rim + .22 * streak);
    gl_FragColor = vec4(rgb, 1.0);
    #include <colorspace_fragment>
  }
`;

export function createGarageCarShimmer() {
  const cache = new Map<string, BufferGeometry>();
  let material: ShaderMaterial | undefined;
  let mesh: Mesh | undefined;
  let active: Host | undefined;
  let modelId = '';
  let startedAt = 0;
  const masks = new Map<Object3D, number>();

  function release(host?: Host): void {
    if (!active || (host && host !== active)) return;
    mesh?.removeFromParent();
    for (const [node, mask] of masks) node.layers.mask = mask;
    masks.clear();
    active = undefined;
    modelId = '';
  }

  return {
    release,
    show(host: Host, id: string, now: number, animate: boolean): boolean {
      if (active !== host || id !== modelId) {
        release();
        const geometry = cache.get(id) ?? createGarageShimmerGeometry(id);
        if (!geometry) return false;
        cache.set(id, geometry);
        material ??= new ShaderMaterial({
          uniforms: { tint: { value: new Color() }, time: { value: 0 }, flowEnabled: { value: 0 } },
          vertexShader, fragmentShader,
        });
        if (!mesh) {
          mesh = new Mesh(geometry, material);
          mesh.name = 'Garage loading silhouette';
        }
        mesh.geometry = geometry;
        mesh.userData.garageShimmer = id;
        material.uniforms.tint!.value.setHex(colors[id] ?? colors.roadster2!);
        for (const part of host.car.children) part.traverse(node => {
          masks.set(node, node.layers.mask);
          node.layers.set(HIDDEN_LAYER);
        });
        host.car.add(mesh);
        active = host;
        modelId = id;
        startedAt = now;
      }
      material!.uniforms.time!.value = Math.max(0, now - startedAt);
      material!.uniforms.flowEnabled!.value = Number(animate);
      return true;
    },
    dispose(): void {
      release();
      material?.dispose();
      for (const geometry of cache.values()) geometry.dispose();
      cache.clear();
    },
  };
}
