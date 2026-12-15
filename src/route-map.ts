import { classicMinimapShortcuts, SHORTCUT_DASH } from './minimap-shortcuts.ts';
import { endlessGraphRoad } from './endless-opening.ts';
import { classicRoadRoute } from './classic-road-routes.ts';
import { hasRoadProfile, profileRoad } from './track-profile-road.ts';
import { raceTrack } from './race-tracks.ts';
import { minimapGraph } from './course-minimap.ts';
import { COURSE_RUNTIMES } from './course-runtimes.ts';
import { getCourseMinimapProjection } from './course-route-map.ts';
import { routeLength } from './course-route-frame.ts';
import { groundAt } from './course-items.ts';
import type { CourseRuntime } from './course-race.ts';
import { CIRCUIT_ID, circuitDistance } from './circuit-track.ts';
import { trackOverview, trackPoint } from './track-paths.ts';
import { SKY_SPIRAL } from './sky-track.ts';
import { createNearbyRouteMap } from './nearby-route-map.ts';
import { tokyoMapFeatures, tokyoMapGeometry, tokyoBranchHistory, branchMarker } from './tokyo-route-map.ts';
import { createTravelledPath } from './navigation-road-progress.ts';
import { t, trackName, getLocale } from './i18n.ts';
import { RACE_DRIVER_IDS } from './race-grid.ts';
import { readMinimapScope } from './control-settings.ts';

const NS = 'http://www.w3.org/2000/svg';
interface RoutePoint { x: number; y: number }
interface RouteSample extends RoutePoint { distance: number }
interface RouteDriver { tokyoShortcut?: string; id: string; distance: number; x?: number }
const cache = new Map<string, RouteSample[]>();
const lineCache = new Map<string, string>();
const overpassCache = new Map<string, string>();
const racers = RACE_DRIVER_IDS;
const TRAIL_STEPS = 200;
const LIVE_BOUNDS = { x: -6, y: -6, width: 112, height: 112 };
const LIVE_VIEWBOX = Object.values(LIVE_BOUNDS).join(' ');
const NAVIGATION_VIEWBOX = '0 0 112 112';
interface GradeCue extends RoutePoint { distance: number; direction: 'up' | 'down' }
const gradeCache = new Map<string, GradeCue[]>();
// Write only when the value changed: the live map updates every frame.
const setIfChanged = (node: SVGElement, name: string, value: string): void => {
  if (node.getAttribute(name) !== value) node.setAttribute(name, value);
};
const clamp = (x: number): number => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));
const svg = (tag: string, attrs: Record<string, string | number> = {}): SVGElement => {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
};
export function routeSamples(trackId: string): RouteSample[] {
  if (!cache.has(trackId)) cache.set(trackId, trackOverview(trackId, trackId === 'spiral' ? 256 : 128));
  return cache.get(trackId)!;
}
const pointText = (p: {x: number; y: number}): string => `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
export function routePolyline(trackId: string): string {
  let line = lineCache.get(trackId);
  if (line === undefined) {
    line = routeSamples(trackId).map(p => pointText({x: p.x * 100, y: p.y * 100})).join(' ');
    lineCache.set(trackId, line);
  }
  return line;
}
// Mark only the elevated exit arc; all coordinates come from the cached centreline.
// No additional route geometry or per-frame SVG elements are constructed.
export function spiralUpperRoutePolyline(trackId: string): string {
  if (trackId !== 'spiral') return '';
  let line = overpassCache.get(trackId);
  if (line === undefined) {
    const start = (SKY_SPIRAL.start + SKY_SPIRAL.end) / 2;
    const samples = routeSamples(trackId).filter(p => p.distance > start && p.distance < SKY_SPIRAL.end);
    line = [pointText(routeMarker(trackId, start)),
      ...samples.map(p => pointText({x: p.x * 100, y: p.y * 100})),
      pointText(routeMarker(trackId, SKY_SPIRAL.end))].join(' ');
    overpassCache.set(trackId, line);
  }
  return line;
}
export function routeMarker(trackId: string, distance: number): RoutePoint {
  const samples = routeSamples(trackId);
  const total = raceTrack(trackId)!.length;
  const value = clamp((trackId === CIRCUIT_ID ? circuitDistance(distance) : distance) / total) * (samples.length - 1);
  const index = Math.min(Math.floor(value), samples.length - 2);
  const frac = value - index, a = samples[index], b = samples[index + 1];
  return { x: (a.x + (b.x - a.x) * frac) * 100, y: (a.y + (b.y - a.y) * frac) * 100 };
}
// Static chevron on the high half of the real helix. It is not another road
// path or a per-frame DOM update, and its heading comes from routeMarker().
export function spiralUpperDirectionChevron(trackId: string): string {
  if (trackId !== 'spiral') return '';
  const at = SKY_SPIRAL.start + (SKY_SPIRAL.end - SKY_SPIRAL.start) * .72;
  const previous = routeMarker(trackId, at - 20), next = routeMarker(trackId, at + 20);
  const point = routeMarker(trackId, at);
  const dx = next.x - previous.x, dy = next.y - previous.y, length = Math.hypot(dx, dy) || 1;
  const ux = dx / length, uy = dy / length;
  return [
    { x: point.x - ux * 1.6 - uy * 2.0, y: point.y - uy * 1.6 + ux * 2.0 },
    { x: point.x + ux * 2.5, y: point.y + uy * 2.5 },
    { x: point.x - ux * 1.6 + uy * 2.0, y: point.y - uy * 1.6 - ux * 2.0 },
  ].map(pointText).join(' ');
}
// The mini-map's two static grade hints use the actual 3D centreline and the
// same cached map coordinates as racer markers. No independent route model.
export function routeElevationCues(trackId: string): readonly GradeCue[] {
  if (trackId !== 'alpine' && trackId !== 'cosmic') return [];
  if (!gradeCache.has(trackId)) {
    let climb = { distance: 0, delta: 1.2 };
    let descent = { distance: 0, delta: -1.2 };
    for (const sample of routeSamples(trackId).slice(1, -1)) {
      const delta = trackPoint(trackId, sample.distance + 50).y - trackPoint(trackId, sample.distance - 50).y;
      if (delta > climb.delta) climb = { distance: sample.distance, delta };
      if (delta < descent.delta) descent = { distance: sample.distance, delta };
    }
    const cues: GradeCue[] = [climb, descent].filter(c => c.distance > 0).map(c => ({
      ...routeMarker(trackId, c.distance), distance: c.distance,
      direction: c.delta > 0 ? 'up' : 'down',
    }));
    gradeCache.set(trackId, cues);
  }
  return gradeCache.get(trackId)!;
}
// A gap in the road (`.claude/rules/route-minimap.md`): the route line is cut over the true span,
// a dotted jump crosses it and two caps close both ends. Spans come from the physics' own data:
// classic `type: 'gap'` sections (Sky Spiral's from SKY_JUMPS) and each course runtime's `noRoad`.
interface GapPaths { cut: string; caps: string }
const gapCache = new Map<string, GapPaths | null>();
const GAP_STEPS = 8, GAP_CAP = 3.5; // samples per span; cap half-length in map units
export function routeGapPaths(trackId: string): GapPaths | null {
  if (gapCache.has(trackId)) return gapCache.get(trackId)!;
  const graph = minimapGraph(trackId), noRoad = COURSE_RUNTIMES[trackId]?.spec.noRoad;
  const projection = graph && noRoad ? getCourseMinimapProjection(graph) : null;
  const spans = projection ? Object.entries(noRoad!).flatMap(([edgeId, gaps]) => gaps.map(([from, to]) => ({ from, to,
    at: (s: number) => { const p = projection.marker(edgeId, s); return { x: p.x * 100, y: p.y * 100 }; } })))
    : graph ? [] : (raceTrack(trackId)?.sections ?? []).filter(s => s.type === 'gap')
      .map(({ from, to }) => ({ from, to, at: (d: number) => routeMarker(trackId, d) }));
  let cut = '', caps = '';
  for (const { from, to, at } of spans) {
    const points = Array.from({ length: GAP_STEPS + 1 }, (_, i) => at(from + (to - from) * i / GAP_STEPS));
    cut += `M${points.map(pointText).join(' L')} `;
    for (const [end, toward] of [[points[0], points[1]], [points[GAP_STEPS], points[GAP_STEPS - 1]]]) {
      const dx = toward.x - end.x, dy = toward.y - end.y, length = Math.hypot(dx, dy) || 1;
      const nx = -dy / length * GAP_CAP, ny = dx / length * GAP_CAP;
      caps += `M${pointText({ x: end.x - nx, y: end.y - ny })} L${pointText({ x: end.x + nx, y: end.y + ny })} `;
    }
  }
  const paths = spans.length ? { cut: cut.trim(), caps: caps.trim() } : null;
  gapCache.set(trackId, paths);
  return paths;
}
let nextGapMaskId = 0;
const GAP_STYLE = 'fill:none;vector-effect:non-scaling-stroke;pointer-events:none;';
const routeLabel = (trackId: string, locale: string = getLocale()): string => {
  const label = t('route.aria', { name: trackName(trackId, locale) }, locale);
  return routeElevationCues(trackId).length ? `${label} · ${t('route.grade', undefined, locale)}` : label;
};
export const hasStreamingRouteMap = (trackId: string, mode: string): boolean =>
  (mode === 'endless' || mode === 'elimination') && (!!classicRoadRoute(trackId) || hasRoadProfile(trackId) ||
    mode === 'endless' && !!endlessGraphRoad(trackId));

export function createRouteMap(trackId: string, { live = false, streaming = false }: { live?: boolean; streaming?: boolean } = {}) {
  const graphHighway = streaming ? endlessGraphRoad(trackId) : undefined;
  const streamRoad = streaming && (trackId === 'spiral' || !!(graphHighway ?? classicRoadRoute(trackId) ?? profileRoad(trackId)));
  const element = svg('svg', { viewBox: live ? LIVE_VIEWBOX : '0 0 100 100', class: `route-overview theme-${trackId}`, role: 'img' }); // aria-label: relabel() below
  const initialScope = live ? readMinimapScope() : 'full';
  if (streamRoad) element.setAttribute('data-streaming', 'true');
  // Neither streaming mode keeps authored gaps; Endless only borrows solid sections.
  const gaps = streamRoad ? null : routeGapPaths(trackId);
  const maskId = live && gaps ? `live-route-gap-${++nextGapMaskId}` : null;
  const roadLayer = maskId ? svg('g', { class: 'route-road-layer', mask: `url(#${maskId})` }) : element;
  if (maskId && gaps) {
    // Cut only the road and driven trail. Painting a solid patch over the live
    // map would cover its translucent gradient, especially on small displays.
    // Forced colors must not recolor the black/white mask primitives.
    const mask = svg('mask', { ...LIVE_BOUNDS, id: maskId, maskUnits: 'userSpaceOnUse',
      'mask-type': 'luminance', style: 'forced-color-adjust:none' });
    mask.append(svg('rect', { ...LIVE_BOUNDS, fill: 'white' }),
      svg('path', { d: gaps.cut, class: 'route-gap-cut', 'aria-hidden': 'true',
        style: `${GAP_STYLE}stroke:black;stroke-width:5px;stroke-linecap:butt` }));
    const defs = svg('defs');
    defs.append(mask);
    element.append(defs, roadLayer);
  }
  const graph = graphHighway ? null : minimapGraph(trackId);
  const graphMap = graph ? getCourseMinimapProjection(graph) : null;
  if (graph && graphMap) {
    const required=new Set(graph.groundRoute);
    for (const line of graphMap.svgLines) {
      const shortcut=!required.has(line.edgeId);
      roadLayer.append(svg('polyline', {
        points: line.points,
        class: (shortcut ? 'route-shortcut' : 'route-overview-line') + (line.ground ? '' : ' route-flight-line'),
        'data-edge': line.edgeId, fill: 'none', 'aria-hidden': 'true',
        ...(shortcut ? {'stroke-dasharray':SHORTCUT_DASH,'vector-effect':'non-scaling-stroke'}
          : line.ground ? {} : {'stroke-dasharray':'3 2'}),
      }));
    }
  }
  if (!graphMap) roadLayer.append(svg('polyline', { points: streamRoad ? '' : routePolyline(trackId), class: 'route-overview-line', fill: 'none' }));
  // Road already driven, in the accent colour, rebuilt only when the player crosses one of TRAIL_STEPS samples.
  const total = raceTrack(trackId)!.length;
  const tokyo = trackId === 'tokyo' && !streamRoad;
  const branchHistory = live && tokyo ? tokyoBranchHistory() : undefined;
  const tokyoTrail = branchHistory ? createTravelledPath() : undefined;
  const trail = live && !streamRoad ? svg(tokyo ? 'path' : 'polyline', { points: '', class: 'route-travelled', fill: 'none', 'aria-hidden': 'true' }) : undefined;
  let trailSamples: string[] | undefined, trailStep = -1;
  const trailPoint = (d: number): string => {
    const at = graph && graphMap ? groundAt(graph, d) : null;
    const p = at && graphMap ? graphMap.marker(at.edgeId, at.localS) : routeMarker(trackId, d);
    return pointText(at ? { x: p.x * 100, y: p.y * 100 } : p);
  };
  if (trail) roadLayer.append(trail);
  if (gaps && !maskId) element.append(svg('path', { d: gaps.cut, class: 'route-gap-cut', 'aria-hidden': 'true',
    style: `${GAP_STYLE}stroke:var(--map-bg,#051025);stroke-width:5px;stroke-linecap:butt` }));
  if (tokyo) element.append(tokyoMapFeatures(false, svg));
  else if(!graph&&!streamRoad)for(const route of classicMinimapShortcuts(trackId,false)){
    element.append(svg('path',{d:route.d,class:'route-shortcut','data-shortcut':route.id,
      'stroke-dasharray':SHORTCUT_DASH,'vector-effect':'non-scaling-stroke',fill:'none','aria-hidden':'true'}));
  }
  if (gaps) element.append(
    svg('path', { d: gaps.cut, class: 'route-gap-dots', 'aria-hidden': 'true',
      style: `${GAP_STYLE}stroke:#ff7b54;stroke-width:1.4px;stroke-dasharray:1.4 1.6;stroke-linecap:butt` }),
    svg('path', { d: gaps.caps, class: 'route-gap-caps', 'aria-hidden': 'true',
      style: `${GAP_STYLE}stroke:#ff7b54;stroke-width:1.8px;stroke-linecap:round` }));
  const upper = streamRoad ? '' : spiralUpperRoutePolyline(trackId);
  if (upper) {
    element.append(svg('polyline', { points: upper, class: 'route-spiral-upper', fill: 'none', 'aria-hidden': 'true' }));
    element.append(svg('polyline', { points: spiralUpperDirectionChevron(trackId),
      class: 'route-spiral-direction', fill: 'none', 'aria-hidden': 'true' }));
  }
  for (const cue of streamRoad ? [] : routeElevationCues(trackId)) {
    const { x, y } = cue;
    const top = cue.direction === 'up';
    const tip = (y + (top ? -3 : 3)).toFixed(2);
    const base = (y + (top ? 2 : -2)).toFixed(2);
    element.append(svg('path', {
      d: `M${(x - 2.5).toFixed(2)},${base} L${x.toFixed(2)},${tip} L${(x + 2.5).toFixed(2)},${base} Z`,
      class: 'route-elevation-cue', 'data-direction': cue.direction, 'aria-hidden': 'true',
      style: 'fill:var(--map-player, #ffe9b4);stroke:#0b1a2c;stroke-width:.8;vector-effect:non-scaling-stroke;pointer-events:none',
    }));
  }
  if (!streamRoad) for (const [kind, d] of [['start', 0], ['finish', raceTrack(trackId)!.length]] as const) {
    const edgeId = graph?.groundRoute[kind === 'start' ? 0 : graph.groundRoute.length - 1];
    const p = graphMap && graph && edgeId
      ? graphMap.marker(edgeId, kind === 'start' ? 0 : routeLength(graph, edgeId))
      : routeMarker(trackId, d);
    element.append(svg('circle', { cx: p.x * (graphMap ? 100 : 1), cy: p.y * (graphMap ? 100 : 1), r: 2, class: `route-${kind}` }));
  }
  const navigation = live ? createNearbyRouteMap(trackId, streamRoad, graphHighway) : undefined;
  if (navigation) element.append(navigation.element);
  const markers = new Map<string, SVGElement>();
  if (live) for (const [i, id] of racers.entries()) {
    const marker = svg('circle', { r: id === 'YOU' ? 3.5 : 2.8, class: `route-driver route-driver-${id.toLowerCase()}`, 'data-racer': id });
    marker.append(svg('title'));
    element.append(marker);
    markers.set(id, marker);
  }
  // The player is a rotating arrow plus a pulsing halo (CSS only) drawn above every rival dot.
  const pointer = live ? svg('g', { class: 'route-player-pointer', 'aria-hidden': 'true' }) : undefined;
  if (pointer) {
    // The existing SVG arrow remains visible if this transparent artwork fails to load.
    // BASE_URL keeps the public asset working on GitHub Pages subpaths and in Node tests.
    const artworkUrl = `${import.meta.env?.BASE_URL ?? '/'}feature-assets/minimap-player-marker/player-marker@3x.webp`;
    pointer.append(svg('circle', { r: 7, class: 'route-player-halo' }),
      svg('path', { d: 'M0,-9 L5.5,3 L0,.5 L-5.5,3 Z', class: 'route-player-arrow' }),
      svg('image', { href: artworkUrl, x: -11, y: -11, width: 22, height: 22, class: 'route-player-art' }));
    element.append(pointer);
  }
  const updateDrivers = (drivers: readonly RouteDriver[], course?: CourseRuntime): void => {
    const preference = document.body?.dataset.minimapScope ?? initialScope;
    const nearby = live && (streamRoad || preference === 'nearby');
    if (live) {
      setIfChanged(element, 'data-minimap-scope', nearby ? 'nearby' : 'full');
      setIfChanged(element, 'viewBox', nearby ? NAVIGATION_VIEWBOX : LIVE_VIEWBOX);
    }
    navigation?.setVisible(nearby);
    if (graph) navigation?.observe(drivers.find(driver => driver.id === 'YOU'), course);
    const player = branchHistory && drivers.find(driver => driver.id === 'YOU');
    const progress = branchHistory && player ? branchHistory(player.distance,player.tokyoShortcut) : undefined;
    if (nearby && navigation) {
      const project = navigation.update(drivers, course, progress);
      const active = new Set<string>();
      if (project) for (const driver of drivers) {
        const marker = markers.get(driver.id);
        if (!marker) continue;
        const p = project(driver);
        if (p.x < 4 || p.x > 108 || p.y < 4 || p.y > 108) continue;
        active.add(driver.id);
        setIfChanged(marker, 'cx', p.x.toFixed(2));
        setIfChanged(marker, 'cy', p.y.toFixed(2));
      }
      for (const [id, marker] of markers) setIfChanged(marker, 'visibility', active.has(id) ? 'visible' : 'hidden');
      if (pointer) {
        setIfChanged(pointer, 'visibility', active.has('YOU') ? 'visible' : 'hidden');
        setIfChanged(pointer, 'transform', 'translate(56.00 76.00) rotate(0)');
      }
      return;
    }
    const you = trail && drivers.find(driver => driver.id === 'YOU');
    if (trail && tokyoTrail && progress) {
      const d = tokyoTrail.update(tokyoMapGeometry(false).spans,progress);
      if (d !== null) setIfChanged(trail,'d',d);
    } else if (trail && you) {
      const lap = trackId === CIRCUIT_ID ? circuitDistance(you.distance) : you.distance;
      const step = Math.round(clamp(lap / total) * TRAIL_STEPS);
      if (step !== trailStep) {
        trailStep = step;
        trailSamples ??= Array.from({ length: TRAIL_STEPS + 1 }, (_, i) => trailPoint(i / TRAIL_STEPS * total));
        setIfChanged(trail, 'points', trailSamples.slice(0, step + 1).join(' '));
      }
    }
    const visible = drivers;
    const active = new Set(visible.map(driver => driver.id));
    for (const [id, marker] of markers) {
      setIfChanged(marker, 'visibility', active.has(id) ? 'visible' : 'hidden');
    }
    if (pointer) setIfChanged(pointer, 'visibility', active.has('YOU') ? 'visible' : 'hidden');
    for (const driver of visible) {
      const marker = markers.get(driver.id);
      if (!marker) continue;
      const travel = graphMap ? course?.cars.get(driver.id)?.travel : undefined;
      const at = graph && graphMap ? travel ? { edgeId: travel.currentEdgeId, localS: travel.localS } : groundAt(graph, driver.distance) : null;
      const next = graph && graphMap ? travel ? { edgeId: travel.currentEdgeId, localS: travel.localS + 10 } : groundAt(graph, driver.distance + 10) : null;
      const point = at && graphMap ? graphMap.marker(at.edgeId, at.localS) : branchMarker(driver.tokyoShortcut,driver.distance) ?? routeMarker(trackId, driver.distance);
      const ahead = next && graphMap ? graphMap.marker(next.edgeId, next.localS) : branchMarker(driver.tokyoShortcut,driver.distance+10) ?? routeMarker(trackId, driver.distance + 10);
      if (at) { point.x *= 100; point.y *= 100; ahead.x *= 100; ahead.y *= 100; }
      const dx = ahead.x - point.x, dy = ahead.y - point.y;
      const length = Math.hypot(dx, dy) || 1;
      const side = (driver.x ?? 0) * 0.6;
      const x = (point.x - dy / length * side).toFixed(2), y = (point.y + dx / length * side).toFixed(2);
      // Avoid forcing SVG layout/style work on frames whose tiny marker
      // movement is still subpixel at the current map size.
      setIfChanged(marker, 'cx', x);
      setIfChanged(marker, 'cy', y);
      // Arrow tip points along the route; whole degrees keep it from rewriting every frame.
      if (pointer && driver.id === 'YOU') {
        setIfChanged(pointer, 'transform', `translate(${x} ${y}) rotate(${Math.round(Math.atan2(dy, dx) * 180 / Math.PI + 90)})`);
      }
    }
  };
  if (live) updateDrivers(racers.map(id => ({ id, distance: 0 })));
  // Tooltips show the localized player label; data-racer keeps the identity key.
  const relabel = (locale: string = getLocale()): void => {
    element.setAttribute('aria-label', routeLabel(trackId, locale));
    for (const [id, marker] of markers) if (marker.firstChild) marker.firstChild.textContent = id === 'YOU' ? t('hud.you', undefined, locale) : id;
  };
  relabel();
  return { element, updateDrivers, relabel, destroy() { element.remove(); } };
}
