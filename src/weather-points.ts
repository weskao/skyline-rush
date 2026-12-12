import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Points, PointsMaterial, Vector3, type Object3D } from 'three';

const ABOVE_CAR = new Vector3(0, 25, 15);
const COUNT = 180;
const wrap = (v: number, limit: number): number => v - limit * Math.floor(v / limit);

/** The shared rain/snow particle set: 180 deterministic points, drawn range and position driven per frame by world.js. */
export function createWeatherPoints() {
  const positions = new Float32Array(COUNT * 3);
  const homeX = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    homeX[i] = Math.sin(i * 29) * 45;
    positions.set([homeX[i], i * 17 % 32, -(i * 13 % 180)], i * 3);
  }
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(positions, 3).setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', position);
  const points = new Points(geometry, new PointsMaterial({ color: '#b8d8ef', size: .18, transparent: true, opacity: .65, depthWrite: false }));
  // In Stormline the same points become tapered, depth-tested wind streaks instead of bright square dots.
  const rain = { value: 0 }, softSnow = { value: 0 };
  points.material.customProgramCacheKey = () => 'weather-points-rain-snow-v2';
  points.material.onBeforeCompile = shader => {
    shader.uniforms.atlasStormRain = rain;
    shader.uniforms.atlasAuroraSnow = softSnow;
    const uniform = '#include <common>\nuniform float atlasStormRain;';
    shader.vertexShader = shader.vertexShader.replace('#include <common>', uniform)
      .replace('#include <logdepthbuf_vertex>', `
        if (atlasStormRain > 0.5) gl_PointSize = min(gl_PointSize * 8.8, 28.0);
        #include <logdepthbuf_vertex>
      `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', uniform + '\nuniform float atlasAuroraSnow;')
      .replace('#include <map_particle_fragment>', `
        #include <map_particle_fragment>
        if (atlasStormRain > 0.5) {
          vec2 drop = gl_PointCoord - vec2(0.5);
          float across = abs(drop.x - drop.y * 0.34);
          float narrow = 1.0 - smoothstep(0.035, 0.11, across);
          float taper = smoothstep(-0.48, 0.06, drop.y) * (1.0 - smoothstep(0.24, 0.48, drop.y));
          diffuseColor.a *= 0.53 * narrow * taper;
        } else if (atlasAuroraSnow > 0.5) {
          // Soften close flakes without a texture or a second transparent layer.
          float snowRadius = length(gl_PointCoord - vec2(0.5));
          diffuseColor.a *= 1.0 - smoothstep(0.18, 0.49, snowRadius);
        }
      `);
  };
  let lastTime = NaN, lastCount = -1, lastRain = false, lastWind = 0, lastStorm = false;
  function animate(time: number, count: number, raining: boolean, wind: number, streaks = false, roundSnow = false): void {
    const storm = raining && streaks;
    softSnow.value = roundSnow && !raining ? 1 : 0;
    if (time === lastTime && count === lastCount && lastRain === raining && wind === lastWind && storm === lastStorm) return;
    const restore = !wind && !storm && (!!lastWind || lastStorm);
    if (restore) for (let i=0; i<COUNT; i++) positions[i*3] = homeX[i];
    lastTime = time; lastCount = count; lastRain = raining; lastWind = wind;
    lastStorm = storm;
    rain.value = storm ? 1 : 0;
    if (storm) {
      const gust = Math.sin(time * 1.3) * .58;
      for (let i = 0; i < count; i++) {
        const at = i * 3;
        positions[at] = wrap(homeX[i] + time * (4.0 + (i % 7) * .21) + gust + 45, 90) - 45;
        positions[at+1] = wrap(i * 17 - time * (11.8 + (i % 7) * .53), 32) - 30;
      }
    } else if (wind) {
      const drift = wind * time + Math.sin(time * .72) * 1.25;
      for (let i=0; i<count; i++) {
        const at = i*3;
        positions[at] = wrap(homeX[i] + drift * (.73 + (i % 9) * .055) + 45, 90) - 45;
        positions[at+1] = wrap(i * 17 - time * (2.1 + (i % 7) * .23), 32) - 30;
      }
    } else {
      for (let i=0; i<count; i++) positions[i*3+1] = (i * 17 + time * (raining ? -18 : -3)) % 32;
    }
    position.clearUpdateRanges();
    position.addUpdateRange(0, (restore ? COUNT : count) * 3);
    position.needsUpdate = true;
  }
  return { positions, geometry, points, animate };
}

/** Centres the weather on the car as drawn this frame (banked/turning roads move it off its lane x and world z=0). */
export function centerWeatherOn(weather: Object3D, car: Object3D) {
  weather.position.copy(car.position).add(ABOVE_CAR);
}
