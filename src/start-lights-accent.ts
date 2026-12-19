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
    if (!calm) gate.animate(
      [{ transform: 'translateX(-50%) scaleX(.28)', opacity: .92 },
        { transform: 'translateX(-50%) scaleX(1)', opacity: 0 }],
      motionOptions(step === 'GO' ? 'base' : 'fast'));
  };
}
