import { shallowRef } from 'vue';
import { dialogTabIndex } from './dialog-navigation.ts';

const historyKey = 'skylineRushModeGallery';
let dismiss: (restore?: boolean) => void = () => {};
export const modeGalleryVisible = shallowRef(false);
export const modeGalleryOpen = () => modeGalleryVisible.value;
export function closeModeGallery(restore = true): void { dismiss(restore); }

export function closeModeGalleryAfterEditor(): void {
  if (!modeGalleryOpen()) return;
  const editor = document.querySelector<HTMLDialogElement>('#event-lab-dialog');
  if (editor?.open) editor.addEventListener('close', () => closeModeGallery(), { once: true });
  else closeModeGallery();
}

export function setupModeGallery(): void {
  const page = document.querySelector<HTMLElement>('#lobby-mode-options')!;
  const opener = document.querySelector<HTMLButtonElement>('#lobby-modes-toggle')!;
  const back = page.querySelector<HTMLButtonElement>('#mode-gallery-back')!;
  const done = page.querySelector<HTMLButtonElement>('#mode-gallery-done')!;
  const buttons = Array.from(page.querySelectorAll<HTMLButtonElement>('button[data-race-mode]'));
  const available = () => buttons.filter(button => !button.disabled);
  let entry: string | undefined, counter = 0, closing = false, restore = true;
  const inactive = new Map<HTMLElement, string | null>();

  const hide = () => {
    if (page.hidden) return;
    page.hidden = true;
    modeGalleryVisible.value = false;
    delete document.body.dataset.modeGalleryOpen;
    opener.setAttribute('aria-expanded', 'false');
    for (const [element, hidden] of inactive) {
      element.inert = false;
      if (hidden === null) element.removeAttribute('aria-hidden'); else element.setAttribute('aria-hidden', hidden);
    }
    inactive.clear();
    entry = undefined;
    closing = false;
    if (restore && !opener.disabled) opener.focus({ preventScroll: true });
  };

  const close = (returnFocus = true) => {
    if (page.hidden || closing) return;
    restore = returnFocus;
    if (entry && history.state?.[historyKey] === entry) {
      closing = true;
      history.back();
    } else hide();
  };
  dismiss = close;

  window.addEventListener('popstate', () => {
    if (entry && history.state?.[historyKey] !== entry) hide();
  });

  function open(key?: string) {
    if (!page.hidden || document.body.dataset.phase !== 'ready' || document.querySelector('dialog[open]')) return;
    page.hidden = false;
    modeGalleryVisible.value = true;
    document.body.dataset.modeGalleryOpen = '';
    opener.setAttribute('aria-expanded', 'true');
    // The editor opens as a nested native top-layer panel. Other Home surfaces
    // must not receive touch, keyboard or assistive-technology focus here.
    for (const child of page.parentElement!.children) {
      if (!(child instanceof HTMLElement) || child === page || child.id === 'event-lab-dialog' || child.inert) continue;
      inactive.set(child, child.getAttribute('aria-hidden'));
      child.inert = true;
    }
    restore = true;
    try {
      entry = `${performance.timeOrigin}:${++counter}`;
      history.pushState({ ...history.state, [historyKey]: entry }, '');
    } catch { entry = undefined; }
    page.scrollTop = 0;
    for (const panel of page.querySelectorAll('#mode-gallery-catalog, #mode-gallery-briefing')) panel.scrollTop = 0;
    const modes = available();
    const selected = modes.find(button => button.getAttribute('aria-pressed') === 'true');
    if (key) (selected ?? modes[key === 'ArrowDown' ? 0 : modes.length - 1] ?? back).focus();
    else back.focus({ preventScroll: true });
    for (const element of inactive.keys()) element.setAttribute('aria-hidden', 'true');
  }

  opener.addEventListener('click', () => open());
  opener.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault(); event.stopPropagation();
    open(event.key);
  });
  back.addEventListener('click', () => close());
  done.addEventListener('click', () => close());

  page.addEventListener('keydown', event => {
    event.stopPropagation(); // Never send a driving shortcut through the chooser.
    if (event.key === 'Escape') { event.preventDefault(); close(); return; }
    const target = document.activeElement as HTMLButtonElement;
    const modes = available();
    if (event.key === 'Tab') {
      const focusable = [...page.querySelectorAll<HTMLElement>('button, summary, a[href], input, select, [tabindex]')]
        .filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length &&
          getComputedStyle(el).visibility === 'visible');
      const end = focusable.at(-1) ?? done;
      if (event.shiftKey && target === back) { event.preventDefault(); end.focus(); }
      else if (!event.shiftKey && target === end) { event.preventDefault(); back.focus(); }
      return;
    }
    const index = modes.indexOf(target);
    if (index < 0) return;
    const next = dialogTabIndex(index, modes.length, event.key);
    if (next === null) return;
    event.preventDefault();
    modes[next]?.focus();
  });
}
