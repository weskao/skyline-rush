import { mkdir, writeFile } from 'node:fs/promises';
import { parseAtlasRngSeed, seedAtlasPageRng } from './atlas-rng.mjs';
import { summariseAtlasDriveBudget } from './atlas-drive-budget.mjs';
import { join } from 'node:path';
import { parseAtlasFixedClock, parseAtlasFixedMetres, parseAtlasOrbitAngle, resolveAtlasDepthMethod, supportsAtlasFixedRunout } from './atlas-fixed-poses.mjs';
import { atlasReentryVisits, finishAtlasReentry, usableAtlasBudgetRow } from './atlas-reentry-report.mjs';
import { TRACK_DETAIL_STATIONS } from '../src/track-detail-look.ts';
import { raceTrack } from '../src/race-tracks.ts';

const rngSeed = parseAtlasRngSeed(process.env.ATLAS_RNG_SEED);
const stationTrials = process.env.ATLAS_STATION_TRIALS === '1';
const rngEvidence = rngSeed === null ? {} : { rngSeed };
const tracks = process.argv.slice(2);
const driveDune = process.env.ATLAS_DUNE_DRIVE === '1';
const fullCanyon = process.env.ATLAS_CANYON_FULL_DRIVE === '1';
const fullAurora = process.env.ATLAS_AURORA_FULL_DRIVE === '1';
const tourTrack = process.env.ATLAS_TOUR_DRIVE;
if (tourTrack && !['taipei','alpine','coastal','cosmic'].includes(tourTrack)) throw Error('Unsupported World Tour replay track');
const measuredTrack=process.env.ATLAS_MEASURED_DRIVE;
if(measuredTrack&&!['dune-tempest','monsoon-ruins','skyfall-archipelago','volcanic-crown','stormline-megacity','frostbite-canyon'].includes(measuredTrack))throw Error('Unsupported measured mainline replay track');
const fullClassic=fullCanyon||fullAurora||Boolean(tourTrack||measuredTrack);
const classicRoute = (measuredTrack?process.env.ATLAS_MEASURED_ROUTE:tourTrack?process.env.ATLAS_TOUR_ROUTE:fullAurora?process.env.ATLAS_AURORA_ROUTE:process.env.ATLAS_CANYON_ROUTE) ?? 'road';
if (!['road','shortcut','flight'].includes(classicRoute) || (classicRoute==='shortcut'&&!fullClassic)) throw Error('Classic shortcut requires the full replay');
if(classicRoute==='flight'&&!['dune-tempest','skyfall-archipelago'].includes(measuredTrack))throw Error('Choose a supported measured graph for the flight replay');
if(classicRoute==='shortcut'&&['dune-tempest','skyfall-archipelago'].includes(measuredTrack))throw Error('Measured graph routes need a branch-specific replay');
const driveCanyon = fullCanyon || process.env.ATLAS_CANYON_DRIVE === '1';
const driveClassic=driveCanyon||fullAurora||Boolean(tourTrack||measuredTrack);
const driveOnly = driveDune || driveClassic;
const driveBudget = process.env.ATLAS_DRIVE_BUDGET === '1';
const transparentOption=process.env.ATLAS_TRANSPARENT_CAR;
if (transparentOption!==undefined&&!['0','1'].includes(transparentOption)) throw Error('ATLAS_TRANSPARENT_CAR must be 0 or 1');
const transparentAudit=transparentOption==='1';
if (driveBudget && !fullClassic) throw Error('Drive budget requires a full replay');
const pick = tracks.length ? tracks : driveDune ? ['dune-tempest'] : driveCanyon ? ['canyon'] : fullAurora ? ['aurora'] : tourTrack ? [tourTrack] : measuredTrack ? [measuredTrack] : Object.keys(TRACK_DETAIL_STATIONS);
if ((measuredTrack&&(driveDune||driveCanyon||fullAurora||tourTrack||pick.some(id=>id!==measuredTrack))) || (tourTrack&&(driveDune||driveCanyon||fullAurora||pick.some(id=>id!==tourTrack))) || (fullAurora&&(driveDune||driveCanyon||pick.some(id=>id!=='aurora'))) || (driveDune && driveCanyon) || (driveDune && pick.some(id => id !== 'dune-tempest')) ||
    (driveCanyon && pick.some(id => id !== 'canyon'))) throw Error('Choose one driven flight probe on its own route');
// Coast has its own runtime kit instead of the four Atlas landmark stations.
const coastFixedRunout = tracks.length === 1 && tracks[0] === 'coast'
  && !!process.env.ATLAS_FIXED_M && process.env.ATLAS_FIXED_RUNOUT === '1';
if (!coastFixedRunout && pick.some(id => !Object.hasOwn(TRACK_DETAIL_STATIONS,id))) throw Error('Unknown atlas track');
const output = process.env.ATLAS_CAPTURE_DIR;
const replayPhotos = parseAtlasFixedMetres(process.env.ATLAS_DRIVE_PHOTO_M,'ATLAS_DRIVE_PHOTO_M').sort((a,b)=>a-b);
if (replayPhotos.length && (!fullClassic || !output)) throw Error('Replay photos require a full drive and ATLAS_CAPTURE_DIR');
const spacing = Number(process.env.ATLAS_SWEEP_M ?? 0);
const sweepOnly = process.env.ATLAS_SWEEP_ONLY === '1';
const maskCar = process.env.ATLAS_MASK_CAR === '1';
const checkGround = process.env.ATLAS_CHECK_GROUND === '1';
const fullCar = process.env.ATLAS_FULL_CAR === '1';
const sceneryOnly = process.env.ATLAS_SCENERY_ONLY === '1';
const budget = process.env.ATLAS_RENDER_BUDGET === '1';
const reentry = process.env.ATLAS_RENDER_REENTRY === '1';
const stationSolo = process.env.ATLAS_STATION_SOLO === '1';
const fixedMetres = parseAtlasFixedMetres(process.env.ATLAS_FIXED_M);
const motion = process.env.ATLAS_MOTION ?? 'no-preference';
if (!['reduce','no-preference'].includes(motion)) throw Error('ATLAS_MOTION must be reduce or no-preference');
const {timeOffset,absoluteTime} = parseAtlasFixedClock(process.env.ATLAS_FIXED_TIME_OFFSET_S,
  process.env.ATLAS_FIXED_ABSOLUTE_TIME_S, fixedMetres.length>0);
const fixedCamera = process.env.ATLAS_FIXED_CAMERA ?? 'chase';
if (!['chase','cockpit'].includes(fixedCamera)) throw Error('ATLAS_FIXED_CAMERA must be chase or cockpit');
const depthMethod = resolveAtlasDepthMethod(process.env.ATLAS_DEPTH_METHOD, fullClassic, fixedMetres.length>0 && fixedCamera==='chase');
if (transparentAudit&&(!fullClassic||depthMethod!=='direct')) throw Error('Transparent car audit requires a full replay with direct depth');
const fixedOrbit = parseAtlasOrbitAngle(process.env.ATLAS_FIXED_ORBIT_DEG,fixedMetres.length>0,fixedCamera);
if (fixedCamera==='cockpit' && !fixedMetres.length) throw Error('The cockpit camera requires fixed visual poses');
if (fixedMetres.length && (driveOnly || spacing || sweepOnly || fullCar || checkGround || maskCar || budget || reentry)) {
  throw Error('Fixed visual poses cannot be combined with a replay, sweep, or budget');
}
if (stationSolo && (driveOnly || spacing || fixedMetres.length || budget || reentry)) {
  throw Error('Station solo is only for the four reference station captures');
}
if (fixedMetres.length && tracks.length!==1) throw Error('Choose one track for fixed visual poses');
const runoutOption=process.env.ATLAS_FIXED_RUNOUT;
if (runoutOption!==undefined && runoutOption!=='1') throw Error('ATLAS_FIXED_RUNOUT accepts only 1');
const runout=runoutOption==='1';
const finish=fixedMetres.length ? raceTrack(pick[0]).length : 0;
const beyond=fixedMetres.filter(m=>m>finish);
if (runout && (!fixedMetres.length || fixedCamera!=='chase' || !supportsAtlasFixedRunout(pick[0]))) {
  throw Error('Runout review requires fixed chase poses on a supported point-to-point atlas track');
}
if (runout && (!beyond.length || beyond.some(m=>m>finish+400))) {
  throw Error('Runout review needs at least one post-finish pose and permits at most 400 m');
}
if (!runout && beyond.length) throw Error('Fixed pose is past the course finish; opt in to a fixed runout review');
if (reentry && budget) throw Error('Choose static budgets or re-entry budgets, not both');
const visits = reentry ? atlasReentryVisits(pick) : [];
if ((budget || reentry) && (driveOnly || spacing || sweepOnly || fullCar || checkGround || maskCar)) throw Error('Render-budget snapshots cannot be combined with a sweep or replay');
const lane = Number(process.env.ATLAS_SWEEP_LANE_M ?? 0);
if (!Number.isInteger(spacing) || spacing < 0 || (spacing > 0 && spacing < 25) || (sweepOnly && !spacing)) throw Error('Invalid atlas sweep spacing');
if (sceneryOnly && !fullCar) throw Error('Scenery-only filtering needs the full-car depth probe');
if (fullCar && (!spacing || driveOnly)) throw Error('Full-car depth probe requires a sweep');
if (!Number.isFinite(lane) || Math.abs(lane)>9 || (lane!==0 && ((!spacing && !fixedMetres.length) || driveOnly))) throw Error('Invalid atlas lane offset');
const quality = process.env.ATLAS_QUALITY ?? 'medium';
const expectedReplayStations = quality === 'low' ? 0 : 4;
const altitude = Number(process.env.ATLAS_ALTITUDE ?? 0);
const view = process.env.ATLAS_VIEW ?? 'desktop';
const viewport = view === 'portrait' ? { width:390,height:844 }
  : view === 'landscape' ? { width:844,height:390 } : { width:640,height:360 };
if (!['desktop','portrait','landscape'].includes(view) || !['medium','high',...(fixedMetres.length || reentry || fullClassic ? ['low'] : [])].includes(quality) ||
  !Number.isFinite(altitude) || altitude < 0 || altitude > 12 || (checkGround && (!spacing || altitude !== 0 || driveOnly))) throw Error('Invalid atlas browser scenario');
if (output) await mkdir(output, { recursive: true });
// Invalid scenarios must fail without resolving either browser dependency.
const [{ chromium }, { createServer }] = await Promise.all([import('@playwright/test'), import('vite')]);
const software = process.env.ATLAS_SOFTWARE_WEBGL === '1';
// Keep camera CSS dimensions unchanged; a smaller software depth buffer makes long reconnaissance runs tractable.
const softwarePixelRatio=measuredTrack || budget || reentry ? .55 : .75;
const launch = process.env.ATLAS_CHROMIUM ? { executablePath: process.env.ATLAS_CHROMIUM } : { channel: 'chrome' };
// Prebundle only the fixture we navigate to; scanning unrelated test HTML can
// trigger dependency reload loops on a clean authenticated verification checkout.
const fixture = 'tests/fixtures/track-atlas-run.html';
const server = await createServer({ cacheDir:process.env.ATLAS_VITE_CACHE, optimizeDeps: { entries: [fixture] },
  server: { host: '127.0.0.1', port: 0, watch: null, hmr: false } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ ...launch, args: ['--enable-unsafe-swiftshader', ...(software ? ['--use-angle=swiftshader'] : [])] });
  const summary = [];
  const budgetReport = {source: software ? 'swiftshader-static-render-counters' : 'browser-static-render-counters',
    ...rngEvidence, viewport, motion, deviceScaleFactor: software ? softwarePixelRatio : 1, rows: []};
  for (const id of reentry ? pick.slice(0,1) : pick) {
    const page = await browser.newPage({ viewport, reducedMotion:motion, hasTouch:view !== 'desktop', isMobile:view !== 'desktop', deviceScaleFactor: software ? softwarePixelRatio : 1 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error' && message.text().startsWith('THREE.')) errors.push(message.text()); });
    try {
      if (rngSeed !== null) await page.addInitScript(seedAtlasPageRng,rngSeed);
      await page.goto(server.resolvedUrls.local[0] + fixture);
      // A fresh Vite optimization can reload the first page before its module is ready.
      try { await page.waitForFunction(() => window.atlasReady,{},{timeout:45000}); }
      catch (error) {
        if (error.name!=='TimeoutError') throw error;
        await page.reload();
        await page.waitForFunction(() => window.atlasReady,{},{timeout:45000});
      }
      if (coastFixedRunout && quality!=='low') await page.evaluate(q=>window.atlasWarmCoastFixedRunout(q),quality);
      // Each page has its own render context and must prime the target race.
      if (fullCar || fullClassic || (fixedMetres.length && depthMethod==='direct')) {
        const { unobstructed, obstructed, directUnobstructed, directObstructed, transparentUnobstructed, transparentCovered, restored } = await page.evaluate(
          args => window.atlasCoverageSelfCheck(...args), [id, quality, depthMethod, transparentAudit]);
        if (!restored || unobstructed.expected < 100 || unobstructed.visible < unobstructed.expected * .98 ||
            obstructed.expected !== unobstructed.expected || obstructed.visible !== 0)
          throw Error('Full-car depth probe self-check failed: ' + JSON.stringify({ unobstructed, obstructed, restored }));
        if(depthMethod==='direct'&&(!directUnobstructed||directUnobstructed.expected<100||
           directUnobstructed.visible!==directUnobstructed.expected||
           directObstructed?.expected!==directUnobstructed.expected||directObstructed.visible!==0))
          throw Error('Direct depth probe self-check failed: '+JSON.stringify({directUnobstructed,directObstructed}));
        if(transparentAudit&&(!transparentCovered||!transparentUnobstructed||
           transparentUnobstructed.overlay?.touched!==0||transparentCovered.expected!==transparentCovered.visible||
           transparentCovered.overlay?.strong<.85*transparentCovered.visible||
           transparentCovered.overlay?.pixels!==transparentCovered.visible))
          throw Error('Transparent car probe self-check failed: '+JSON.stringify({transparentUnobstructed,transparentCovered}));
      }
      if (fixedMetres.length) {
        const poses=[];
        for (const metres of fixedMetres) {
          const shot=await page.evaluate(args=>window.atlasFixedPose(...args),[id,metres,quality,lane,altitude,fixedCamera,timeOffset,fixedOrbit,runout && metres>finish,absoluteTime,depthMethod]);
          poses.push(shot);
          if (output) await page.screenshot({path:join(output,id+'-'+metres+'.png')});
          if (shot.glError || (fixedCamera==='chase' && !shot.depth?.expected) || shot.wheels.wheels!==4 || shot.wheels.hits.length) process.exitCode=1;
          console.log(JSON.stringify(shot));
        }
        if (output) await writeFile(join(output,'fixed-poses.json'),JSON.stringify({
          ...rngEvidence,id,viewport,quality,lane,altitude,camera:fixedCamera,...(fixedOrbit ? {orbitDegrees:fixedOrbit} : {}),...(runout ? {runout:true} : {}),motion,depthMethod,timeOffset,...(absoluteTime === null ? {} : {absoluteTime}),deviceScaleFactor:software ? softwarePixelRatio : 1,poses,errors,
        },null,2));
        if (errors.length) { console.error(errors);process.exitCode=1; }
        continue;
      }
      if (reentry) {
        for (const visit of visits) {
          const row=await page.evaluate(([id,q])=>window.atlasRenderBudget(id,q),[visit.id,quality]);
          const data={round:visit.round,...row};
          budgetReport.rows.push(data);
          console.log(JSON.stringify(data));
          if (!usableAtlasBudgetRow(row)) process.exitCode=1;
        }
        const warmDelta=finishAtlasReentry(budgetReport.rows);
        const unresolved=warmDelta.filter(row=>row.geometryDelta===null || row.textureDelta===null ||
          row.geometryDelta>0 || row.textureDelta>0);
        if (unresolved.length) {
          console.error('Atlas warm re-entry has incomparable or growing resource counters',unresolved);
          process.exitCode=1;
        }
        if (output) await writeFile(join(output,'render-reentry.json'),JSON.stringify({
          ...budgetReport, source:software?'swiftshader-reentry-counters':'browser-reentry-counters',warmDelta,errors,
        },null,2));
        if (errors.length) { console.error(errors); process.exitCode=1; }
        continue;
      }
      if (budget) {
        for (const preset of ['low','medium','high']) {
          const row = await page.evaluate(([id,q]) => window.atlasRenderBudget(id,q), [id,preset]);
          budgetReport.rows.push(row);
          console.log(JSON.stringify(row));
          if (row.glError || !Number.isFinite(row.load.drawCalls) || row.load.drawCalls <= 0 ||
              (preset==='low' ? row.mounted : !row.mounted || !row.inFrustum)) process.exitCode=1;
        }
        if (errors.length) { console.error(id,errors); process.exitCode=1; }
        continue;
      }
      const rows = [];
      for (let station = 0; !driveOnly && !sweepOnly && station < 4; station++) {
        const result = await page.evaluate(args => window.atlasRun(...args), [id, station, quality, altitude, stationSolo, stationTrials]);
        rows.push({ station, ...result });
        if (output && result.mounted) await page.screenshot({ path: join(output, id + '-' + station + '.png') });
      }
      const drive = driveDune ? await page.evaluate(q => window.atlasDriveDune(q), quality)
        : driveClassic ? await page.evaluate(args => window.atlasDriveClassic(...args), [id, quality, fullClassic, classicRoute, driveBudget, replayPhotos,depthMethod,transparentAudit]) : null;
      if (replayPhotos.length) {
        if (drive.photos.length !== replayPhotos.length) throw Error('The replay did not reach every requested photo metre');
        for (const photo of drive.photos) {
          const [prefix, bytes] = photo.image.split(',');
          if (prefix !== 'data:image/png;base64' || !bytes) throw Error('No presented PNG at '+photo.target+' m');
          photo.file = id+'-drive-'+photo.target+'.png';
          await writeFile(join(output,photo.file),Buffer.from(bytes,'base64'));
          delete photo.image;
        }
      }
      if (driveBudget) {
        if(drive.renderSamples.length!==drive.frames) throw Error('A replay sample has no render counters');
        drive.renderBudget={
          source:software?'swiftshader-replay-render-counters':'browser-replay-render-counters',
          ...summariseAtlasDriveBudget(drive.renderSamples),
        };
      }
      const sweep = spacing && !driveOnly ? await page.evaluate(args => window.atlasSweep(...args), [id, quality, altitude, spacing, maskCar, checkGround, lane, fullCar, sceneryOnly]) : null;
      const report = {...rngEvidence, id, quality, altitude, view, motion, stationSolo, maskCar, checkGround, lane, fullCar, sceneryOnly, rows, sweep, drive, errors };
      summary.push(report);
      if (output) await writeFile(join(output, id + '.json'), JSON.stringify(report, null, 2));
      console.log(id, JSON.stringify({ mounted: rows.filter(x=>x.mounted).length, framed:rows.filter(x=>x.inFrustum).length,
        draws:rows.map(row=>row.drawDelta), changes:rows.map(row=>row.changedPixels), occludesPlayer:rows.map(row=>row.playerCenterPixels), player:rows.every(row=>row.player), sceneryOnly, sweep, drive:driveBudget?{...drive,renderSamples:undefined}:drive, errors }));
    } finally { await page.close(); }
  }
  if (budget && output) await writeFile(join(output,'render-budgets.json'),JSON.stringify(budgetReport,null,2));
  if (summary.some(r=>r.errors.length || (r.drive && (((driveCanyon||driveDune)&&(!r.drive.crossed || !r.drive.exited)) || r.drive.frames<10 ||
     (driveDune && (r.drive.peakSpeed<85 || r.drive.checkpoint<3 || r.drive.rejections)) ||
     (driveClassic && (r.drive.falls || (driveCanyon&&r.drive.minGapAltitude<2.5) ||
       (fullClassic && (!r.drive.finished || r.drive.stations.length!==expectedReplayStations || r.drive.wheelChecks<300 || (classicRoute==='shortcut'&&(!r.drive.shortcutChecks.length||r.drive.shortcutChecks.some(x=>x.covered<x.length*.95))) || (classicRoute==='flight'&&(r.drive.rejections||!r.drive.flightGaps.length||r.drive.flightGaps.some(g=>g.minAltitude<3||!g.steps))))))) || r.drive.problems.length)) || (r.sweep && (!r.sweep.sampled || !r.sweep.atlasFrames || r.sweep.failures.length)) ||
    r.rows.some(x=>!x.mounted || !x.inFrustum || !x.player || !Number.isFinite(x.drawDelta) ||
      x.drawDelta<0 || x.drawDelta>2 || !x.changedPixels || x.playerCenterPixels!==0))) process.exitCode=1;
} finally {
  await browser?.close();
  await server.close();
}
