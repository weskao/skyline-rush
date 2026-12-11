/** The skip affordance does not submit results or leave the race. */
export function bindFinishCinematicUI(button: HTMLButtonElement, finishCamera: () => boolean, skip: () => void) {
  let visible = false;
  const dissolve = document.createElement('span');
  dissolve.className = 'finish-entry-light';
  dissolve.setAttribute('aria-hidden', 'true');
  dissolve.hidden = true;
  button.before(dissolve);
  button.addEventListener('click', skip);
  return {
    finishCamera,
    showFinishSkip(next: boolean) {
      if (next === visible) return;
      visible = next;
      button.hidden = dissolve.hidden = !next;
    },
  };
}
