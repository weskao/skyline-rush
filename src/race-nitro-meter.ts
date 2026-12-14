import { setDriftPreview, createNitroSegmentUpdater, setAttributeIfChanged, setTextIfChanged } from './hud-dom.ts';
import { interpolate, t } from './i18n.ts';
import type { NitroDisplayState } from './nitro-readiness.ts';

const NITRO_LABELS: Record<NitroDisplayState, string> = {
  ready: 'hud.nitroReady',
  active: 'hud.nitroActive',
  charging: 'hud.nitroCharging',
  disabled: 'hud.nitroUnavailable',
};

/** Own the real three-charge readout and its short refill cue without polling layout. */
export function createRaceNitroMeter(fuelStat: HTMLElement, button?: HTMLButtonElement) {
  const hud = document.createElement('div');
  hud.className = 'nitro-hud';
  hud.innerHTML = `<img data-wave3-hud-art="hud-nitro" src="${import.meta.env.BASE_URL}feature-assets/mobile-controls-hud/raster/hud-nitro@3x.webp" alt="" decoding="async"><span id="nitro-status">${t('hud.nitroCount', { n: 0 })}</span><div id="nitro-meter" class="nitro-meter" role="meter" aria-label="${t('hud.nitroAria')}" aria-valuemin="0" aria-valuemax="3" aria-valuenow="0">${Array.from({ length: 3 }, () => '<span class="nitro-segment"><i></i></span>').join('')}</div>`;
  fuelStat.append(hud);
  const icon = hud.querySelector('img');
  icon?.addEventListener('error', () => icon.remove(), { once: true });
  const segments = [...hud.querySelectorAll<HTMLElement>('.nitro-segment')];
  const updaters = segments.map(createNitroSegmentUpdater);
  const nitroStatus = hud.querySelector<HTMLElement>('#nitro-status')!;
  const nitroMeter = hud.querySelector<HTMLElement>('#nitro-meter')!;
  let previousNitro = 0, refillUntil = 0;

  return {
    update(now: number, phase: string, reserve: number, pending: number, state: NitroDisplayState, tierCaption: string, calm: boolean, copy: Record<string, string>): void {
      const status = copy[NITRO_LABELS[state]]!;
      const racing = phase === 'racing';
      setAttributeIfChanged(nitroMeter, 'data-nitro-state', state);
      if (button) setAttributeIfChanged(button, 'aria-label', status);
      // Keep the spoken value from rounding up to a whole charge before it is usable.
      const charge = String(Math.min(Math.floor(reserve) + .99, Math.round(reserve * 100) / 100));
      // An unchanged write still queues a mutation record (the real ring test observes this attribute).
      if (nitroMeter.getAttribute('aria-valuenow') !== charge) nitroMeter.setAttribute('aria-valuenow', charge);
      nitroMeter.classList.toggle('is-max', reserve >= 3);
      nitroMeter.classList.toggle('is-low', reserve > 0 && reserve < .6);
      if (reserve > previousNitro && racing) refillUntil = now + .6;
      setAttributeIfChanged(nitroMeter, 'data-refilling', String(racing && now < refillUntil));
      const label = state === 'active' ? tierCaption : status;
      setTextIfChanged(nitroStatus, state === 'charging'
        ? interpolate(copy['hud.nitroCount']!, { n: (Math.floor(reserve * 10) / 10).toFixed(1) })
        : label);
      setAttributeIfChanged(nitroMeter, 'aria-valuetext', `${label} · ${charge} / 3`);
      for (const [index, update] of updaters.entries()) {
        setDriftPreview(segments[index]!, reserve - index, pending);
        const fill = Math.min(1, Math.max(0, reserve - index));
        update(fill, fill === 1 && previousNitro < index + 1, racing && !calm);
      }
      previousNitro = reserve;
    },
    memory: () => previousNitro,
    restore(reserve: number): void { previousNitro = reserve; refillUntil = 0; },
    relabel(): void { setAttributeIfChanged(nitroMeter, 'aria-label', t('hud.nitroAria')); },
  };
}
