import { SKY_SPIRAL } from './sky-track.ts';
import { TOKYO_TOWER } from './tokyo-layout.ts';

// Showcase art direction: the player and a rival hover with animated jets,
// like the original Skyline Rush launch screen. Other rivals ground the shot.
// Keep the 50° FOV / three-quarter chase camera at the ORIGINAL home-screen
// distance and scale; cameraHeight is the offset ABOVE the hovering car. Use each 3D road's own tangent to avoid looking off-track.
export interface CameraPose {
  cameraSide: number;
  cameraBack: number;
  cameraHeight: number;
  lookSide: number;
  lookAhead: number;
  lookHeight: number;
}
export interface HeroPreview extends CameraPose {
  distance: number;
  /** Station of the front three-quarter hero, past the landmark so it stands behind the car. */
  heroDistance?: number;
  /** The hero's low lens cannot frame this landmark from any station (Harbor's 90 m beacon on a curved loop): keep the chase. */
  chaseOnly?: true;
  landmark: string;
}
export const HERO_PREVIEWS: Readonly<Record<string, HeroPreview>> = Object.freeze({
  // Signature-landmark shots: the same chase camera pitched up (lookHeight)
  // to frame the landmark ahead, right of the home UI panel. `heroDistance` is the front three-quarter
  // hero's station past the landmark, measured with inspectLandmarks (in frame between the panels,
  // unobstructed > .6 on desktop and portrait; tests/home-hero-all-tracks-browser.spec.js).
  'harbor-circuit': { distance: 0, chaseOnly: true, landmark: 'beacon', cameraSide: 8.3, cameraBack: 11.8, cameraHeight: 3.5,
    lookSide: -1.4, lookAhead: 3.5, lookHeight: 5 },
  // The rebuilt approach sweeps toward the tower on the right. Shoot from the left kerb.
  spiral: { distance: SKY_SPIRAL.start - 465, landmark: 'sky-tower', cameraSide: -6.5, cameraBack: 11.8, cameraHeight: 3.5,
    lookSide: -1.4, lookAhead: 3.5, lookHeight: 5.5 },
  // The full portrait orbit clears the kerbside bus stop at this point.
  taipei: { distance: 1090, heroDistance: 1690, landmark: 'office', cameraSide: 8.3, cameraBack: 11.8, cameraHeight: 3.5,
    lookSide: -1.4, lookAhead: 3.5, lookHeight: 5 },
  // The earlier bend brings the tower clear of the Home overlays with the shared pose.
  tokyo: { distance: TOKYO_TOWER.at - 490, heroDistance: TOKYO_TOWER.at + 60, landmark: 'tower', cameraSide: 8.3, cameraBack: 11.8, cameraHeight: 3.5,
    lookSide: -1.4, lookAhead: 7, lookHeight: 7 },
  alpine: { distance: 5540, heroDistance: 6240, landmark: 'mountain', cameraSide: 8.3, cameraBack: 11.8, cameraHeight: 3.5,
    lookSide: -1.4, lookAhead: 3.5, lookHeight: 9 },
  coastal: { distance: 1410, heroDistance: 1690, landmark: 'lighthouse', cameraSide: 8.3, cameraBack: 11.8, cameraHeight: 3.5,
    lookSide: -1.4, lookAhead: 3.5, lookHeight: 6 },
  cosmic: { distance: 3900, heroDistance: 4175, landmark: 'cosmic-gate', cameraSide: 8.3, cameraBack: 11.8, cameraHeight: 3.5,
    lookSide: -1.4, lookAhead: 3.5, lookHeight: 5 },
  // Cyan crystal sentinels stand 350 m ahead on the left (frozen-basin 1150 m), on the open basin floor.
  'frostbite-canyon': { distance: 800, landmark: 'crystal-sentinels', cameraSide: 8.3, cameraBack: 11.8, cameraHeight: 3.5,
    lookSide: -1.4, lookAhead: 3.5, lookHeight: 6 },
});
/** Showcase dolly-out candidates (metres behind the base chase pose), nearest first: the first that fits wins. */
export const SHOWCASE_BACKS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 20, 26, 32, 40];
// Behind the player in road metres and lane offset: the hero looks back down the road at them.
export const HERO_RIVALS = Object.freeze([{ back: 8, x: -6 }, { back: 16, x: -9 }, { back: 24, x: -3 }] as const);
export const previewDistance = (id: string, hero = false): number =>
  (hero ? HERO_PREVIEWS[id]?.heroDistance : undefined) ?? HERO_PREVIEWS[id]?.distance ?? 340;
export const isCuratedPreview = (id: string): boolean => !!HERO_PREVIEWS[id];

// Crucible views of both selectable cars and the live Coast frustum: a 42° lens
// with a 6%-of-frame optical shift keeps the whole hero and all three rivals at
// wide desktop aspect. A centered 38° cut both distant rivals out of the shot.
export const DESKTOP_HOME_CAMERA = '(min-width: 1200px) and (min-height: 701px) and (min-aspect-ratio: 31/20) and (pointer: fine)';
// A front three-quarter introduction has its own aim. The old chase, explicit angles,
// non-Coast tracks and Garage keep their existing rigs.
export const COAST_HERO_DESKTOP_QUERY = '(min-width: 1360px) and (min-height: 800px) and (min-aspect-ratio: 31/20) and (pointer: fine)';
export const COAST_HERO_CLOSE_QUERY = '(min-width: 1420px) and (min-height: 880px) and (min-aspect-ratio: 31/20) and (pointer: fine)';
export const COAST_HERO_PORTRAIT_QUERY = '(min-width: 360px) and (max-width: 480px) and (min-height: 800px) and (orientation: portrait)';
export const COAST_HERO_POSES = Object.freeze({
  desktop: Object.freeze({ cameraSide: 7.4, cameraBack: -9.3, cameraHeight: 2.9, lookSide: 1.3, lookAhead: -1, lookHeight: 3.05 }),
  close: Object.freeze({ cameraSide: 7.4, cameraBack: -5.6, cameraHeight: 2.4, lookSide: 1.5, lookAhead: -1.5, lookHeight: 2.62 }),
  portrait: Object.freeze({ cameraSide: 5.9, cameraBack: -6.0, cameraHeight: 2.05, lookSide: .15, lookAhead: .1, lookHeight: 2.65 }),
}) satisfies Readonly<Record<string, CameraPose>>;
const COAST_HERO_FOV = 42;
const COAST_HOME_FILM_SCALE = Math.tan(COAST_HERO_FOV * Math.PI / 360);
export function prepareHomeShowcaseLens(
  camera: { aspect: number; filmOffset: number; getFilmWidth(): number },
  desktopCoast: boolean,
  widescreenHero = false,
): number {
  // The static hero gets an extra 10% of frame width toward center, but
  // the wider road-first Drive view retains its established optical offset.
  const horizontalShift = widescreenHero ? .32 : .12;
  // Three.js expresses the optical shift in film millimeters, not frame widths.
  const shift = desktopCoast ? horizontalShift * COAST_HOME_FILM_SCALE * camera.getFilmWidth() * camera.aspect : 0;
  if (camera.filmOffset !== shift) camera.filmOffset = shift;
  return desktopCoast ? COAST_HERO_FOV : 50;
}

/** Garage home pose buttons: ground / flight display pose and the opened airbrake wing. */
export interface GaragePose { mode: 'ground' | 'flight'; wing: boolean }

export function previewPlayer<T extends object>(
  id: string, car: T, idleTime = 0, reducedMotion = false, groundedShowcase = false, pose: GaragePose | null = null,
) {
  // Curated World Tour views differ in landmark framing, never in AIRFLOW pose:
  // every existing or future track rests on its own road when AIRFLOW is on.
  // An explicit Garage pose outranks AIRFLOW; the wing opens through the car's own airbrake state.
  const grounded = pose ? pose.mode === 'ground' : groundedShowcase;
  return { ...car,
    altitude:grounded ? 0
      : 1.6+(reducedMotion?0:Math.sin(idleTime*1.1)*.12),
    thrusting:!grounded&&!reducedMotion,
    ...(pose?.wing ? { braking: true } : null),
  };
}

/** Fit the live arrival's intended wheel stance before the camera measures the silhouette. */
export function previewTrackPlayer<T extends object>(
  id: string, car: T, time: number, reducedMotion: boolean, garagePose: GaragePose | null,
  station: { distance: number; grounded: boolean; arrival: boolean },
) {
  return { ...previewPlayer(id, car, time, reducedMotion, station.grounded, garagePose),
    distance: station.distance, settleWheelTilt: station.arrival };
}

export function previewRival<T extends object>(
  id: string, index: number, rival: T, idleTime = 0, reducedMotion = false, hero = false,
) {
  const info=HERO_PREVIEWS[id];
  // The front three-quarter hero looks back along the road: the field follows the player, one rival flying.
  const back=HERO_RIVALS[index];
  if(hero&&back) return {...rival,
    distance:previewDistance(id,true)-back.back,x:back.x,
    altitude:index===0 ? 4.5+(reducedMotion?0:Math.sin(idleTime*1.25+.6)*.22) : 0,
    thrusting:index===0&&!reducedMotion,
  };
  // The measured Canyon and Aurora bend away before the old, distant rival slots.
  if(!info && id!=='canyon' && id!=='aurora') return {...rival,
    distance:340+35+index*28,altitude:index===0?5:0,
    thrusting:index===0,
  };
  // Put three rivals in the same readable shot on curving, elevated roads.
  // Rival 0 visibly flies with its nozzles on; the remaining two show lane depth.
  const fly=index===0;
  // The tower is right of Sky Spiral's approach and the camera shoots from the left.
  const towerSide = id === 'spiral';
  return { ...rival,
    distance:previewDistance(id)+(towerSide ? 6+index*8 : 12+index*15),
    x:((towerSide ? [4,8,10] : [-4,0,4])[index] ?? 0),
    altitude:fly ? 4.5+(reducedMotion?0:Math.sin(idleTime*1.25+.6)*.22) : 0,
    thrusting:fly&&!reducedMotion,
  };
}

/** Shared home-camera poses: only landmark art direction varies by track. */
export function showcaseCameraPose(id: string, view = 'drive', time = 0, portrait = false): CameraPose {
  const info = HERO_PREVIEWS[id];
  const drive = {
    cameraSide: portrait ? 7.8 * Math.sign(info?.cameraSide ?? 8.3) : (info?.cameraSide ?? 8.3),
    cameraBack: portrait ? 13.8 : (info?.cameraBack ?? 11.8),
    cameraHeight: portrait ? 4.3 : (info?.cameraHeight ?? 3.5),
    lookSide: portrait ? 1 : (info?.lookSide ?? -1.4),
    lookAhead: info?.lookAhead ?? 3.5,
    lookHeight: info?.lookHeight ?? 1.6,
  };
  if (view === 'drive') return drive;
  const angle = view === 'orbit' ? time * .18 : ({front:Math.PI,rear:0,left:-Math.PI/2,right:Math.PI/2} as Partial<Record<string, number>>)[view];
  if (angle === undefined) return drive;
  // Landscape aims 4 m to the camera's left, so the car sits right of the home panel as in the drive shot.
  // Portrait aims at the car itself: a literal 0, since -cos(angle)*0 is -0.
  return { cameraSide:Math.sin(angle)*9, cameraBack:Math.cos(angle)*9, cameraHeight:portrait ? 3.9 : 3.6,
    lookSide:portrait ? 0 : -Math.cos(angle)*4.25, lookAhead:portrait ? 0 : -Math.sin(angle)*4.25, lookHeight:2.4 };
}
