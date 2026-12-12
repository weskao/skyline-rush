import { panelsView, updatePanelsView } from './control-panels-view-state.ts';

export const canOpenControlsPanel = (phase: string): boolean => phase === 'ready' || phase === 'paused' || phase === 'finished';

interface ControlPanelDependencies {
  getRacePhase: () => string;
  clearRebinding: () => void;
  clearControls: () => void;
  hidePerformanceNotice: () => void;
  restorePerformanceNotice: () => void;
}

export function setupControlPanels({
  getRacePhase, clearRebinding, clearControls, hidePerformanceNotice, restorePerformanceNotice,
}: ControlPanelDependencies) {
  const dialog = document.querySelector<HTMLDialogElement>('#settings-panel')!;
  const gear = document.querySelector<HTMLButtonElement>('#settings-button')!;
  const close = dialog.querySelector<HTMLButtonElement>('#settings-close')!;
  const content = dialog.querySelector<HTMLElement>('.settings-content')!;
  const driving = dialog.querySelector<HTMLButtonElement>('#controls-button')!;

  function toggleSettings(open = !dialog.open): void {
    if (!open) {
      if (dialog.open) dialog.close();
      return;
    }
    const phase = getRacePhase();
    driving.disabled = !canOpenControlsPanel(phase);
    if (dialog.open || driving.disabled || document.querySelector('dialog[open]')) return;
    hidePerformanceNotice();
    clearControls();
    updatePanelsView({ settingsOpen: true });
    dialog.showModal();
    close.focus({ preventScroll: true });
  }
  close.addEventListener('click', () => toggleSettings(false));
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    updatePanelsView({ settingsOpen: false });
    clearRebinding();
    // The close event is queued and can land after an Escape already resumed the race, which cleared the controls
    // itself: keys pressed since are driving input (a held Space is FLY), and focus stays with the race, not the gear.
    const resumed = !canOpenControlsPanel(getRacePhase());
    if (!resumed) clearControls();
    if (!document.querySelector('dialog[open]') && !document.body.classList.contains('layout-editing')) {
      restorePerformanceNotice();
      // An opening can be skipped before this queued close event runs. Never steal the lobby's new focus.
      const focused = document.activeElement;
      if (!resumed && (!focused || focused === document.body || dialog.contains(focused))) gear.focus({ preventScroll: true });
    }
  });
  dialog.addEventListener('keydown', event => event.stopPropagation());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)
      toggleSettings(false);
  });
  for (const details of dialog.querySelectorAll<HTMLDetailsElement>('.settings-content :is(.vfx-tuning, #hud-3x-source-gallery)')) {
    details.addEventListener('toggle', () => {
      if (!dialog.open || !details.open || !details.getClientRects().length) return;
      const first = details.querySelector('summary')?.nextElementSibling;
      const pane = content.getBoundingClientRect();
      if (!first || first.getBoundingClientRect().bottom <= pane.bottom - 6) return;
      // Reveal the first controls in this pane only. Keep focus on the
      // disclosure and leave the dialog header, actions and page untouched.
      content.scrollTop += Math.max(0, details.getBoundingClientRect().top - pane.top - 6);
    });
  }
  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-settings-section]')) {
    button.addEventListener('click', () => {
      clearRebinding();
      updatePanelsView({ section: button.dataset.settingsSection as typeof panelsView.section });
      content.scrollTop = 0;
    });
  }
  return { toggleSettings };
}
