import { createAnimationGate } from './hud-dom.ts';

/** Animates only the decorative beam; digits and the three lamp states stay steady. */
export function createStartLightsAccent(
  beam: Pick<Element, 'animate'>,
  motionOptions: (name: string) => { duration: number; easing: string },
) {
  const gate = createAnimationGate(beam);
  let race: object | undefined;
  let last: string | undefined;
  return (currentRace: object, step: string, visible: boolean, calm: boolean): void => {
    if (race !== currentRace) {
      race = currentRace;
      last = undefined;
      gate.cancel();
    }
    if (!visible || calm) gate.cancel();
    if (!visible || step === last) return;
    last = step;
    if (calm) return;
    const launch = step === 'GO';
    gate.animate([
      { transform: launch ? 'translateX(-50%) scaleX(.2)' : 'translateX(-50%) scaleX(1)', opacity: .8 },
      { transform: launch ? 'translateX(-50%) scaleX(.9)' : 'translateX(-50%) scaleX(.55)', opacity: 1, offset: .4 },
      { transform: launch ? 'translateX(-50%) scaleX(1.25)' : 'translateX(-50%) scaleX(.15)', opacity: 0 },
    ], motionOptions(launch ? 'base' : 'fast'));
  };
}
