// Owner request (2026-12-20): the live course minimap and its distance caption stay out of view
// on every device until GO. Pausing during the countdown keeps it hidden; GO reveals it.

/** Whether the race has not started yet; a pause keeps the state it was entered from. */
export function isRacePrestart(phase: string, wasPrestart: boolean): boolean {
  return phase === 'paused' ? wasPrestart : phase === 'countdown';
}

/** Mirror the pre-start state on `body[data-race-prestart]` for the HUD stylesheet. */
export function publishRacePrestart(phase: string, body: HTMLElement = document.body): void {
  body.toggleAttribute('data-race-prestart', isRacePrestart(phase, body.hasAttribute('data-race-prestart')));
}
