import {
  COAST_HERO_CLOSE_QUERY, COAST_HERO_DESKTOP_QUERY, COAST_HERO_PORTRAIT_QUERY, COAST_HERO_POSES,
  DESKTOP_HOME_CAMERA, HERO_PREVIEWS, prepareHomeShowcaseLens, type CameraPose,
} from './track-preview.ts';

type Lens = Parameters<typeof prepareHomeShowcaseLens>[0];
interface HomeVisual {
  enabled: boolean;
  airflow: boolean;
  view: string;
  homeHero: boolean;
}

/** Keep Home optics, eligibility and the externally visible camera state in sync. */
export function createHomeShowcaseCamera(
  canvas: HTMLCanvasElement,
  camera: Lens,
  enableCoastCamera: boolean,
  query: (media: string) => Pick<MediaQueryList, 'matches'> = media => matchMedia(media),
) {
  const wide = enableCoastCamera ? query(DESKTOP_HOME_CAMERA) : null;
  const desktop = enableCoastCamera ? query(COAST_HERO_DESKTOP_QUERY) : null;
  const close = enableCoastCamera ? query(COAST_HERO_CLOSE_QUERY) : null;
  const portrait = enableCoastCamera ? query(COAST_HERO_PORTRAIT_QUERY) : null;
  const frame = { homeStage: false, homeFit: false, heroPose: null as CameraPose | null, showroom: false, homeFov: 50, portraitShift: undefined as number | undefined };

  return function update(
    trackId: string, visual: HomeVisual, preview: boolean,
    alternateStage: boolean, foldable: boolean, snapshot: boolean, comingSoon = false, authoredShot = false,
  ) {
    const home = preview && !alternateStage && !(visual.enabled && visual.airflow);
    frame.homeStage = home && !comingSoon;
    // Every Home stage, Coming Soon included, fits the player clear of the panels (track-showcase.md).
    frame.homeFit = home && !authoredShot && enableCoastCamera && visual.homeHero && visual.view === 'drive';
    // Every track, Coming Soon included, opens on the front three-quarter hero in front of its own scene.
    const heroDrive = home && !authoredShot && visual.view === 'drive' && !foldable && !HERO_PREVIEWS[trackId]?.chaseOnly;
    frame.heroPose = heroDrive && visual.homeHero
      ? close?.matches ? COAST_HERO_POSES.close : desktop?.matches ? COAST_HERO_POSES.desktop : portrait?.matches ? COAST_HERO_POSES.portrait : null
      : null;
    frame.showroom = !!frame.heroPose && frame.homeStage && trackId === 'coast'; // Coast's painted plate only
    frame.portraitShift = frame.heroPose === COAST_HERO_POSES.portrait ? .211 : undefined;
    const heroActive = frame.heroPose ? 'true' : 'false';
    if (!snapshot && canvas.dataset.homeHero !== heroActive) {
      canvas.dataset.homeHero = heroActive;
      canvas.dispatchEvent(new Event('home-hero-change'));
    }
    const widescreenHero = frame.heroPose === COAST_HERO_POSES.desktop || frame.heroPose === COAST_HERO_POSES.close;
    frame.homeFov = prepareHomeShowcaseLens(camera, wide?.matches === true
      && (!!frame.heroPose || heroDrive && frame.homeStage && trackId === 'coast'), widescreenHero); // other chases keep 50°
    return frame;
  };
}
