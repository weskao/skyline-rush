interface UIKeyHandlers {
  isEditingLayout: () => boolean;
  exitLayout: () => void;
  handleRebind: (event: KeyboardEvent) => boolean;
}

const activator = 'button, a[href], summary, input:is([type="button"], [type="reset"], [type="submit"])';

export function installUIKeydown({ isEditingLayout, exitLayout, handleRebind }: UIKeyHandlers): void {
  const enterOrigins = new Map<string, Element | null>();
  document.addEventListener('keydown', event => {
    if (event.repeat && event.key === 'Escape' && !event.isComposing) {
      // The first Escape belongs to the innermost popup; holding it cannot dismiss the next layer.
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (event.key === 'Enter' && !event.isComposing) {
      const control = (event.target as Element | null)?.closest?.(activator) ?? null;
      if (!event.repeat) enterOrigins.set(event.code, control);
      else if (control && enterOrigins.has(event.code) && control !== enterOrigins.get(event.code)) {
        // Native button activation must not follow focus into or out of a dialog during one key hold.
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
    }
    // Capture phase: exiting the layout editor must not also pause/resume the race.
    if (isEditingLayout() && event.code === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      exitLayout();
      return;
    }
    handleRebind(event);
  }, { capture: true });
  document.addEventListener('keyup', event => enterOrigins.delete(event.code), { capture: true });
  window.addEventListener('blur', () => enterOrigins.clear());
}
