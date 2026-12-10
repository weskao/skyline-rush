import { RACE_PRELUDE_SKIP_KEY } from './race-prelude.ts';

export function bindRacePreludeUI(button: HTMLButtonElement, preference: HTMLInputElement, available: () => boolean, skip: () => void) {
  let visible = false;
  try { preference.checked = localStorage.getItem(RACE_PRELUDE_SKIP_KEY) === '1'; } catch { /* Session only. */ }
  preference.addEventListener('change', () => {
    try { localStorage.setItem(RACE_PRELUDE_SKIP_KEY, preference.checked ? '1' : '0'); } catch { /* Session only. */ }
  });
  button.addEventListener('click', skip);
  window.addEventListener('keydown', event => {
    if (!visible || !['Escape', 'Space'].includes(event.code)) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (!event.repeat) skip();
  }, { capture: true });
  return {
    racePrelude: () => available() && !preference.checked,
    showPreludeSkip(next: boolean) {
      if (next === visible) return;
      visible = next;
      button.hidden = !next;
      document.body.toggleAttribute('data-race-prelude', next);
      if (next) button.focus({ preventScroll: true });
      else if (document.activeElement === button) button.blur();
    },
  };
}
