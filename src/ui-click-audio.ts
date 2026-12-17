type MenuCue = 'menu-tap' | 'menu-select' | 'menu-confirm' | 'menu-back';

const controlSelector = 'button, summary, a[href], input[type="button"], input[type="submit"], input[type="reset"], input[type="checkbox"], input[type="radio"], [role="button"], [role="option"], [role="tab"], [role="switch"]';
const unavailable = ':disabled, [aria-disabled="true"], [aria-busy="true"], [hidden], [inert]';
// These handlers play their own sound after a download, transition, capture or reward.
// Synchronous cues are detected per event instead, so new buttons can opt in without a list.
const ownsFeedback = [
  '[data-click-sfx="own"]', '#startup-enter', '#start-button', 'body[data-phase="finished"] #again-button', '#guide-start-race', '#daily-start', '#daily-card-start', '#cup-resume',
  '#track-choose-confirm', '#photo-save', '#photo-close', '#vehicle-reset-button', '#activate-item', '[data-wave3-reset]',
  '.acquisition-apply', '.demo-confirm .demo-primary', '.garage-mission-claim',
  // Native change events happen after click bubbles and already play the selection cue.
  '#clean-trial', 'input[data-race-rule]',
].join(',');
const back = '.close-button, [data-click-sfx="back"], #mode-gallery-back, #guide-close, #confirm-cancel, #leave-close, #garage-studio-back, #track-update-cancel, .wave3-store-back, .acquisition-continue';
const select = '[aria-pressed], [aria-selected], [aria-checked], [role="option"], [role="tab"], [role="switch"], input[type="checkbox"], input[type="radio"]';
const confirm = '[data-click-sfx="confirm"], #confirm-accept, #leave-end, #track-update-now, .track-pack-action, #track-choose-download-all, #cloud-sync-now, #mode-gallery-done, #rules-restore, #again-button, .next-button, [type="submit"]';

export function menuCueFor(target: EventTarget | null): MenuCue | null {
  const button = target instanceof Element ? target.closest(controlSelector) : null;
  if (!button || button.closest(unavailable) || button.matches(ownsFeedback) ||
    button.closest('#touch-controls, [data-control]')) return null; // held driving controls own their sound
  if (button.matches(back)) return 'menu-back';
  if (button.matches(confirm)) return 'menu-confirm';
  return button.matches(select) ? 'menu-select' : 'menu-tap';
}

/** Observe explicit cues even when a view captured its callback before audio UI setup. */
export function trackInteractionCues(cue: (name: string, delay?: number) => void) {
  let revision = 0;
  return {
    cue(name: string, delay?: number) {
      if (name !== 'acquisition-stop') revision++;
      cue(name, delay);
    },
    cueRevision: () => revision,
  };
}

export function setupMenuClickAudio(sound: ReturnType<typeof trackInteractionCues>, enabled: () => boolean): void {
  const pending = new WeakMap<Event, { name: MenuCue; revision: number }>();
  document.addEventListener('click', event => {
    // Native keyboard activation is trusted too; scripted follow-up clicks do not replay a cue.
    if (!event.isTrusted || !enabled()) return;
    const name = menuCueFor(event.target);
    if (name) pending.set(event, { name, revision: sound.cueRevision() });
  }, { capture: true, passive: true });
  window.addEventListener('click', event => {
    const action = pending.get(event);
    if (action && enabled() && action.revision === sound.cueRevision()) sound.cue(action.name);
  }, { passive: true });
}
