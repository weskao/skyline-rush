import { getWave3DemoReceipt } from '#wave3-demo-race';
import { mountWave3DemoResults, unmountWave3DemoResults } from './wave3-demo-results-ui.ts';
import { wave3DemoArtUrl } from './wave3-demo-art.ts';

/** Draw the receipt beside the next race action; no payouts on language/UI rerenders. */
let renderRevision = 0;
let shownRace: object | undefined;

export function clearWave3DemoResults(): void {
  renderRevision++;
  shownRace = undefined;
  const container = document.querySelector<HTMLElement>('#result-rewards');
  if (container) unmountWave3DemoResults(container);
}

export async function renderWave3DemoResults(race: { mode: string }, locale: string): Promise<void> {
  const revision = ++renderRevision;
  const container = document.querySelector<HTMLElement>('#result-rewards');
  if (!container) return;
  if (shownRace !== race) { unmountWave3DemoResults(container); shownRace = undefined; }
  const receipt = await getWave3DemoReceipt(race);
  if (revision !== renderRevision || document.body.dataset.phase !== 'finished') return;
  if (!receipt || receipt.snapshot.mode !== 'local-demo') {
    unmountWave3DemoResults(container);
    shownRace = undefined;
    return;
  }
  shownRace = race;
  mountWave3DemoResults({ container, settlement: receipt, locale, raceMode: race.mode,
    artworkUrl: wave3DemoArtUrl('demo-points'),
    bannerUrl: wave3DemoArtUrl('demo-results-banner') });
}
