import { BufferAttribute, Color, Mesh, ShaderMaterial, Vector2, Vector3, type BufferGeometry, type Object3D } from 'three';
import { createGarageShimmerGeometry } from './garage-shimmer-car-data.ts';

type Host = { car: Object3D };
const HIDDEN_LAYER = 31;

/**
 * The car-switch loading look, in one place. The selected car is drawn at once as a neon wireframe:
 * a scan front sweeps along the body, lighting its lines, holds the finished outline, then repeats.
 * Reduced motion shows the finished outline, still. Change the look here; the shader reads these values.
 */
export const GARAGE_LOADING_LOOK = Object.freeze({
  lineColor: 0x3dff9e, // neon green wire and scan glow; fallback for a model without its own colours
  fillColor: 0x020c08, // near-black body, so only the lines carry light
  featureAngleDegrees: 22, // triangle seams flatter than this are not drawn
  lineWidthPx: 1.35, // screen-space wire width
  ghostLine: .16, // brightness of the wire the scan has not reached yet
  contourSpacing: .085, // metres between the faint horizontal scan slices
  contourStrength: .2,
  rimStrength: .32, // edge glow toward the silhouette
  scanSeconds: 1.8, // one sweep plus its hold
  holdFraction: .22, // share of each cycle that holds the finished outline
  scanFrontWidth: .16, // metres
  scanFrontStrength: 1.35,
  pulse: .1, // gentle brightness breathing while animated
});

/**
 * Each car's loading wire is designed from its own look: the line takes the car's signature colour, the
 * body a near-black tint of it. A new selectable car adds its entry here (guarded by the shimmer test).
 */
export const GARAGE_LOADING_COLORS: Readonly<Record<string, Readonly<{ lineColor: number; fillColor: number }>>> = Object.freeze({
  roadster2: Object.freeze({ lineColor: 0xd8f1ff, fillColor: 0x040912 }), // pearl white with a cool ice edge
  'crimson-gt': Object.freeze({ lineColor: 0xff3d52, fillColor: 0x100204 }), // crimson paint
  'riftfin-t2': Object.freeze({ lineColor: 0xffa63a, fillColor: 0x0e0702 }), // matte gray body lit by amber jet glow
  'solar-vortex-gt': Object.freeze({ lineColor: 0xffe42b, fillColor: 0x110e02 }),
  'cyan-widebody-gt': Object.freeze({ lineColor: 0x3de6ff, fillColor: 0x020b10 }), // its namesake cyan
});

export function garageLoadingColors(id: string): { lineColor: number; fillColor: number } {
  const { lineColor, fillColor } = Object.hasOwn(GARAGE_LOADING_COLORS, id) ? GARAGE_LOADING_COLORS[id]! : GARAGE_LOADING_LOOK;
  return { lineColor, fillColor };
}

/**
 * One non-indexed copy of the proxy with an `edge` coordinate per corner. A corner's own component is 1, the
 * others 0, so a component reaches 0 along the opposite edge. Edges on a flat run get +1 so they never draw.
 */
export function createGarageLoadingWire(shape: BufferGeometry, featureAngleDegrees = GARAGE_LOADING_LOOK.featureAngleDegrees): BufferGeometry {
  const wire = shape.index ? shape.toNonIndexed() : shape.clone();
  const position = wire.getAttribute('position');
  const triangles = position.count / 3;
  const normals: Vector3[] = [];
  const owners = new Map<string, number[]>();
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  const key = (i: number) => `${position.getX(i)},${position.getY(i)},${position.getZ(i)}`;
  const edgeKey = (t: number, k: number) => [key(3 * t + (k + 1) % 3), key(3 * t + (k + 2) % 3)].sort().join('|');
  for (let t = 0; t < triangles; t++) {
    a.fromBufferAttribute(position, 3 * t);
    b.fromBufferAttribute(position, 3 * t + 1);
    c.fromBufferAttribute(position, 3 * t + 2);
    normals.push(c.sub(b).cross(a.sub(b)).normalize().clone());
    for (let k = 0; k < 3; k++) {
      const id = edgeKey(t, k);
      owners.set(id, [...owners.get(id) ?? [], t]);
    }
  }
  const crease = Math.cos(featureAngleDegrees * Math.PI / 180);
  const edge = new Float32Array(position.count * 3);
  for (let t = 0; t < triangles; t++) {
    for (let k = 0; k < 3; k++) {
      edge[(3 * t + k) * 3 + k] = 1;
      const others = owners.get(edgeKey(t, k))!.filter(other => other !== t);
      const flat = others.length > 0 && others.every(other => normals[other]!.dot(normals[t]!) >= crease);
      if (flat) for (let v = 0; v < 3; v++) edge[(3 * t + v) * 3 + k] += 1;
    }
  }
  wire.setAttribute('edge', new BufferAttribute(edge, 3));
  return wire;
}

// One opaque, depth-tested mesh, parented to the same actor as the eventual GLB: a single draw call.
const vertexShader = /* glsl */ `
  attribute vec3 edge;
  varying vec3 edgeCoord;
  varying vec3 localPoint;
  varying vec3 viewNormal;
  varying vec3 viewRay;
  void main() {
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    edgeCoord = edge;
    localPoint = position;
    viewNormal = normalize(normalMatrix * normal);
    viewRay = normalize(-p.xyz);
    gl_Position = projectionMatrix * p;
  }
`;
const fragmentShader = /* glsl */ `
  uniform vec3 lineColor;
  uniform vec3 fillColor;
  uniform vec2 scanRange;
  uniform float time;
  uniform float flowEnabled;
  uniform float lineWidthPx;
  uniform float ghostLine;
  uniform float contourSpacing;
  uniform float contourStrength;
  uniform float rimStrength;
  uniform float scanSeconds;
  uniform float holdFraction;
  uniform float scanFrontWidth;
  uniform float scanFrontStrength;
  uniform float pulse;
  varying vec3 edgeCoord;
  varying vec3 localPoint;
  varying vec3 viewNormal;
  varying vec3 viewRay;
  void main() {
    vec3 seam = smoothstep(vec3(0.0), fwidth(edgeCoord) * lineWidthPx, edgeCoord);
    float wire = 1.0 - min(min(seam.x, seam.y), seam.z);
    float slice = abs(fract(localPoint.y / contourSpacing + .5) - .5) * contourSpacing;
    float contour = 1.0 - smoothstep(0.0, fwidth(localPoint.y) * 1.2, slice);
    float rim = pow(1.0 - abs(dot(normalize(viewNormal), normalize(viewRay))), 2.4);
    float sweep = clamp(fract(time / scanSeconds) / (1.0 - holdFraction), 0.0, 1.0);
    float progress = mix(1.0, sweep, flowEnabled);
    float front = mix(scanRange.x - scanFrontWidth, scanRange.y + scanFrontWidth, progress);
    float revealed = 1.0 - smoothstep(front - scanFrontWidth * .5, front + scanFrontWidth * .5, localPoint.z);
    float d = (localPoint.z - front) / scanFrontWidth;
    float frontGlow = exp(-d * d) * flowEnabled * step(sweep, .999);
    float breathe = 1.0 + pulse * flowEnabled * sin(time * 6.2831);
    float light = wire * mix(ghostLine, 1.0, revealed) * breathe
      + (contour * contourStrength + rim * rimStrength) * revealed
      + frontGlow * scanFrontStrength * (.35 + .65 * wire);
    gl_FragColor = vec4(fillColor + lineColor * light, 1.0);
    #include <colorspace_fragment>
  }
`;

function createLoadingMaterial(): ShaderMaterial {
  const { lineColor, fillColor, featureAngleDegrees: _, ...numbers } = GARAGE_LOADING_LOOK;
  const uniforms: Record<string, { value: unknown }> = {
    lineColor: { value: new Color(lineColor) },
    fillColor: { value: new Color(fillColor) },
    scanRange: { value: new Vector2() },
    time: { value: 0 },
    flowEnabled: { value: 0 },
  };
  for (const [name, value] of Object.entries(numbers)) uniforms[name] = { value };
  return new ShaderMaterial({ uniforms, vertexShader, fragmentShader });
}

export function createGarageCarShimmer() {
  const cache = new Map<string, BufferGeometry>();
  let material: ShaderMaterial | undefined;
  let mesh: Mesh | undefined;
  let active: Host | undefined;
  let modelId = '';
  let startedAt = 0;
  const masks = new Map<Object3D, number>();

  function wireFor(id: string): BufferGeometry | undefined {
    const cached = cache.get(id);
    if (cached) return cached;
    const shape = createGarageShimmerGeometry(id);
    if (!shape) return undefined;
    const wire = createGarageLoadingWire(shape);
    shape.dispose();
    wire.computeBoundingBox();
    cache.set(id, wire);
    return wire;
  }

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
        const geometry = wireFor(id);
        if (!geometry) return false;
        material ??= createLoadingMaterial();
        if (!mesh) {
          mesh = new Mesh(geometry, material);
          mesh.name = 'Garage loading silhouette';
        }
        mesh.geometry = geometry;
        mesh.userData.garageShimmer = id;
        const colors = garageLoadingColors(id);
        (material.uniforms.lineColor!.value as Color).setHex(colors.lineColor);
        (material.uniforms.fillColor!.value as Color).setHex(colors.fillColor);
        const { min, max } = geometry.boundingBox!;
        (material.uniforms.scanRange!.value as Vector2).set(min.z, max.z);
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
