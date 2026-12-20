import { createAnimationBatch } from './hud-dom.ts';

/** The simulation owns each beat. No timers survive a pause or re-fire on resume. */
export function createStartLightsAccent(
  streaks: Pick<Element, 'animate'>,
  number: Pick<Element, 'animate'>,
  motionOptions: (name: string) => { duration: number; easing: string },
) {
  const batch = createAnimationBatch();
  let race: object | undefined;
  let last: string | undefined;
  return (currentRace: object, step: string, visible: boolean, calm: boolean): void => {
    if (race !== currentRace) {
      race = currentRace;
      last = undefined;
    }
    if (last !== step || !visible || calm) batch.cancel();
    if (!visible || step === last) return;
    last = step;
    if (calm) return;
    const launch = step === 'GO';
    batch.animate(number, [
      { translate: launch ? '-12% 0' : '0', scale: launch ? '.72' : '1.12', opacity: .8 },
      { translate: '0', scale: '1', opacity: 1 },
    ], motionOptions(launch ? 'slow' : 'base'));
    batch.animate(streaks, [
      { transform: launch ? 'scaleX(.6)' : 'scaleX(1.55)', opacity: 0 },
      { transform: launch ? 'scaleX(1)' : 'scaleX(1.06)', opacity: 1, offset: .24 },
      { transform: launch ? 'scaleX(1.7)' : 'scaleX(.86)', opacity: 0 },
    ], { ...motionOptions('slow'), easing: 'linear' });
  };
}
