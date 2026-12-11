/** The skip affordance does not submit results or leave the race. */
export function bindFinishCinematicUI(button: HTMLButtonElement, finishCamera: () => boolean, skip: () => void) {
  let visible = false;
  button.addEventListener('click', skip);
  return {
    finishCamera,
    showFinishSkip(next: boolean) {
      if (next === visible) return;
      visible = next;
      button.hidden = !next;
    },
  };
}
