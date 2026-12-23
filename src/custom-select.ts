// Draws a native <select> as a page listbox (no OS popup); the hidden select keeps value and input/change events for existing callers.
import { trackDropdown } from './dropdown.ts';
import { placeDropdown } from './dropdown-position.ts';

let count = 0;
const refreshers: Array<() => void> = [];
// Re-sync every select's option text and accessible name after a locale switch.
export const refreshCustomSelects = () => refreshers.forEach(refresh => refresh());

export function customSelect(select: HTMLSelectElement): () => void {
  // The native descriptor is available only in browsers. Avoid touching DOM
  // globals at import time so SSR/build tools and Node tests can import this UI module.
  const nativeValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  if (!nativeValue?.get || !nativeValue?.set) throw new Error('Unsupported HTMLSelectElement.value descriptor');
  const getNativeValue = nativeValue.get, setNativeValue = nativeValue.set;
  const id = `select-${++count}`;
  const accessibleName = (): string => select.getAttribute('aria-label') ?? select.closest('label')?.firstChild?.textContent?.trim() ?? '';
  const name = accessibleName();
  const description = select.getAttribute('aria-describedby');
  const box = document.createElement('span');
  box.className = 'custom-select';
  const button = document.createElement('button');
  const list = document.createElement('ul');
  for (const [key, value] of Object.entries({ type: 'button', role: 'combobox', 'aria-label': name, 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-controls': `${id}-list` })) button.setAttribute(key, value);
  if (description) button.setAttribute('aria-describedby', description);
  Object.assign(list, { id: `${id}-list`, hidden: true });
  list.setAttribute('role', 'listbox');
  list.setAttribute('data-scroll-cue', '');
  list.setAttribute('aria-label', name);
  const floats = typeof list.showPopover === 'function';
  if (floats) list.popover = 'manual';
  const options: HTMLLIElement[] = [];
  const syncOptions = (): void => {
    while (options.length > select.options.length) options.pop()?.remove();
    for (const [i, option] of [...select.options].entries()) {
      let item = options[i];
      if (!item) {
        item = document.createElement('li');
        item.id = `${id}-${i}`;
        item.setAttribute('role', 'option');
        list.append(item);
        options.push(item);
      }
      item.textContent = option.text;
      if (option.lang) item.lang = option.lang;
      else item.removeAttribute('lang');
    }
  };
  syncOptions();
  box.append(button, list);
  select.after(box);
  select.hidden = true;

  let active = 0;
  const sync = () => {
    button.textContent = select.selectedOptions[0]?.text ?? '';
    // An option naming its own language (the locale switch) keeps that lang on the drawn label.
    if (select.selectedOptions[0]?.lang) button.lang = select.selectedOptions[0].lang; else button.removeAttribute('lang');
    options.forEach((item, i) => item.setAttribute('aria-selected', String(i === select.selectedIndex)));
  };
  const highlight = (i: number): void => {
    active = Math.max(0, Math.min(options.length - 1, i));
    options.forEach(item => item.classList.toggle('is-active', item === options[active]));
    const item = options[active];
    if (!item) return;
    button.setAttribute('aria-activedescendant', item.id);
    // Scroll the list itself. scrollIntoView also moves Home and Settings behind the popup.
    const start = item.offsetTop;
    const end = start + item.offsetHeight;
    if (start < list.scrollTop) list.scrollTop = start;
    else if (end > list.scrollTop + list.clientHeight) list.scrollTop = end - list.clientHeight;
  };
  let followViewport: AbortController | undefined;
  const reposition = (event: Event): void => {
    if (event.target !== list) placeDropdown(button, list);
  };
  const toggle = (open: boolean): void => {
    if (open === !list.hidden) return;
    if (!open) {
      followViewport?.abort();
      if (floats) list.hidePopover();
      button.removeAttribute('aria-activedescendant');
    }
    list.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    trackDropdown(box, open, () => toggle(false));
    if (!open) return;
    button.focus({ preventScroll: true });
    if (floats) {
      list.showPopover();
      placeDropdown(button, list);
      followViewport = new AbortController();
      const { signal } = followViewport;
      window.addEventListener('scroll', reposition, { capture: true, passive: true, signal });
      window.addEventListener('resize', reposition, { signal });
      window.visualViewport?.addEventListener('resize', reposition, { signal });
      window.visualViewport?.addEventListener('scroll', reposition, { signal });
    }
    highlight(select.selectedIndex);
  };
  const commit = (i: number): void => {
    toggle(false);
    if (i === select.selectedIndex) return;
    select.selectedIndex = i;
    sync();
    for (const type of ['input', 'change']) select.dispatchEvent(new Event(type, { bubbles: true }));
  };
  // Programmatic `select.value = …` (saved settings, reopened History) must redraw the label too.
  Object.defineProperty(select, 'value', { get: () => getNativeValue.call(select), set: (value: string) => { setNativeValue.call(select, value); sync(); } });

  // The trigger opens or dismisses on pointer activation. A keyboard or
  // assistive-tech activation confirms the highlighted option when already open.
  button.addEventListener('click', event => {
    if (list.hidden) toggle(true);
    else if (event.detail === 0) commit(active);
    else toggle(false);
  });
  button.addEventListener('blur', () => toggle(false));
  button.addEventListener('keydown', event => {
    // Focus stays on the trigger in both states; one held Enter cannot open and then commit.
    if (event.key === 'Enter' && event.repeat && !event.isComposing) {
      event.preventDefault();
      return;
    }
    const destinations: Record<string, number> = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: options.length - 1 };
    const move = destinations[event.key];
    if (move !== undefined) { if (list.hidden) toggle(true); else highlight(move); }
    else if (event.key === 'Escape' && !list.hidden) toggle(false);
    else return;
    // Keeps arrows from steering and Escape from pausing or closing the surrounding dialog.
    event.preventDefault();
    event.stopPropagation();
  });
  // Focus stays on the button, so blur does not close the list before the option click lands.
  list.addEventListener('pointerdown', event => event.preventDefault());
  list.addEventListener('click', event => {
    event.preventDefault(); // cancels the wrapping <label>'s activation
    const clicked = event.target instanceof Element ? event.target.closest<HTMLLIElement>('[role="option"]') : null;
    const i = clicked ? options.indexOf(clicked) : -1;
    if (i >= 0) commit(i);
  });
  sync();
  // Locale switch: option text and the label are rewritten in place by applyI18n/main.js; re-read them here.
  const refresh = () => {
    const label = accessibleName();
    button.setAttribute('aria-label', label);
    list.setAttribute('aria-label', label);
    syncOptions();
    sync();
    if (!list.hidden) {
      if (floats) placeDropdown(button, list);
      highlight(active);
    }
  };
  refreshers.push(refresh);
  return refresh;
}
