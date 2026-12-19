import { ACQUISITION_KIND, type AcquisitionKind } from './acquisition-reveal.ts';

// [start Hz, end Hz, length, delay, gain, waveform, hold through (seconds)]. All motifs go through the SFX bus.
type Note = readonly [number, number, number, number, number, OscillatorType?, number?];
export const FEEDBACK_SOUNDS = {
  'cinematic-ignite': [[62, 97, .21, 0, .048, 'triangle'], [122, 84, .14, .02, .022]],
  'cinematic-reveal': [[138, 68, .24, 0, .035, 'triangle'], [330, 415, .19, .02, .016]],
  'cinematic-logo': [[130.81, 130.81, .34, 0, .044, 'triangle'], [392, 392, .23, .07, .025], [523.25, 523.25, .21, .13, .019]],
  // A held two-tone horn over a dry piston strike. The launch opens up an octave above the first call.
  'grid-3': [[440, 440, .18, 0, .092, 'triangle', .078], [190, 58, .096, 0, .064, 'triangle', .026], [660, 660, .17, .006, .034, 'sawtooth', .065]],
  'grid-2': [[494, 494, .19, 0, .094, 'triangle', .088], [200, 60, .096, 0, .064, 'triangle', .026], [741, 741, .18, .006, .035, 'sawtooth', .075]],
  'grid-1': [[554, 554, .2, 0, .096, 'triangle', .1], [210, 62, .096, 0, .064, 'triangle', .026], [831, 831, .19, .006, .036, 'sawtooth', .085]],
  go: [[880, 880, .42, 0, .098, 'triangle', .21], [170, 46, .29, 0, .066, 'triangle', .06], [1320, 1320, .37, .008, .032, 'sawtooth', .165]],
  // Dry cockpit controls: short, quiet and distinct from a race or reward cue.
  'menu-tap': [[620, 440, .057, 0, .025, 'triangle']],
  'menu-select': [[765, 925, .059, 0, .024, 'triangle']],
  'menu-confirm': [[945, 1140, .084, 0, .027, 'triangle']],
  'menu-back': [[508, 335, .069, 0, .023, 'triangle']],
  'freeze-hit': [[310, 105, .22, 0, .035, 'triangle'], [1750, 960, .26, .014, .025], [2640, 1620, .22, .055, .017]],
  'freeze-thaw': [[1740, 2710, .13, .018, .015], [2210, 1410, .19, .051, .009]],
  'emp-hit': [[162, 63, .29, 0, .035, 'triangle'], [680, 182, .14, .009, .019, 'square'], [543, 146, .1, .108, .014, 'square']],
  'emp-clear': [[156, 265, .14, 0, .021, 'triangle'], [510, 665, .1, .049, .014]],
  'acquisition-track': [[294, 220, .30, 0, .046], [68, 43, .41, 0, .055],
    [146.83, 220, .41, .09, .035, 'triangle'], [293.66, 293.66, .52, .20, .038, 'triangle'],
    [440, 587.33, .53, .35, .035], [784, 784, .42, .54, .022]],
  'acquisition-paint': [[349.23, 522, .44, 0, .050, 'triangle'], [659, 880, .39, .12, .035],
    [1047, 1174.66, .34, .24, .024], [1568, 1568, .34, .30, .014]],
  'acquisition-equipment': [[275, 150, .14, 0, .031], [587, 699, .17, .07, .023], [1175, 1319, .21, .13, .017]],
  'acquisition-clothing': [[220, 349.23, .28, 0, .043, 'triangle'], [440, 440, .34, .09, .032],
    [698.46, 698.46, .39, .20, .027, 'triangle'], [880, 880, .29, .33, .021]],
  'acquisition-item': [[180, 68, .20, 0, .059, 'triangle'], [293.66, 349.23, .30, .10, .045],
    [523.25, 587.33, .32, .21, .039, 'triangle'], [880, 880, .27, .34, .022]],
  'acquisition-medal': [[146.83, 146.83, .82, 0, .050, 'triangle'], [293.66, 293.66, .41, .06, .035],
    [440, 440, .48, .18, .034, 'triangle'], [587.33, 587.33, .64, .31, .046, 'triangle'],
    [880, 880, .66, .43, .035], [1174.66, 1174.66, .51, .53, .025]],
  'acquisition-currency': [[880, 990, .17, 0, .048], [1174.66, 1174.66, .24, .095, .041, 'triangle'],
    [1320, 1760, .29, .185, .033], [2349, 2349, .20, .25, .019]],
  'acquisition-select': [[932, 784, .095, 0, .016]],
  'reward-credited': [[880, 990, .17, 0, .033], [1320, 1568, .25, .09, .028]],
  'reward-mission-ready': [[880, 990, .17, 0, .033], [1320, 1568, .19, .09, .028], [1760, 1865, .24, .21, .021]],
  'redeem-review': [[540, 620, .075, 0, .022], [790, 880, .095, .045, .017]],
  'redeem-cancelled': [[540, 410, .095, 0, .016]],
  'equip-confirmed': [[235, 118, .09, 0, .037], [1047, 784, .11, .035, .017]],
  'action-unavailable': [[370, 280, .15, 0, .025]],
  'reset-confirmed': [[650, 480, .15, 0, .025], [480, 520, .15, .09, .020]],
  'mission-ready': [[720, 900, .13, 0, .021], [1080, 1200, .19, .08, .020]],
  'record-earned': [[784, 880, .15, 0, .027], [1175, 1319, .24, .12, .022]],
  'achievement-earned': [[523, 523, .22, 0, .036], [659, 659, .30, .18, .036], [1047, 1047, .49, .39, .034]],
  'tutorial-complete': [[659, 659, .22, 0, .033], [880, 880, .24, .16, .032], [1175, 1175, .50, .40, .033]],
  victory: [[392, 392, .29, 0, .037], [523, 523, .29, .19, .037], [659, 659, .36, .38, .037],
    [784, 784, .38, .58, .035], [1047, 1047, .79, .87, .035], [523, 523, .71, .87, .023]],
  'elimination-warning': [[720, 720, .12, 0, .035], [720, 720, .15, .17, .033]],
  'rival-eliminated': [[500, 340, .21, 0, .025]],
  'gap-warning': [[495, 420, .12, 0, .037], [495, 420, .17, .16, .035]],
  // Drop, reset command or automatic rescue. Return and touchdown follow the simulated car.
  'recovery-fall': [[298, 86, .60, 0, .034, 'triangle'], [146, 52, .36, .24, .027]],
  'recovery-reset': [[540, 410, .055, 0, .026, 'triangle'], [620, 760, .09, .045, .022]],
  'recovery-rescue': [[337, 212, .12, 0, .033, 'triangle'], [470, 560, .09, .06, .021]],
  'recovery-return': [[155, 330, .23, 0, .037, 'triangle'], [480, 840, .20, .043, .022]],
  'recovery-touchdown': [[125, 52, .17, 0, .054, 'triangle'], [245, 150, .11, .019, .022]],
  'train-crash-contact': [[118, 42, .22, 0, .078, 'triangle']],
  'drift-release': [[260, 105, .17, 0, .042], [690, 1100, .19, .035, .024]],
  'perfect-line': [[1175, 1568, .12, 0, .024], [1760, 2349, .21, .07, .020]],
  'endless-ended': [[330, 220, .21, 0, .039], [245, 135, .37, .15, .031]],
  'nitro-ready': [[660, 1760, .16, 0, .028], [1568, 2093, .13, .11, .024], [2093, 3136, .24, .19, .016]],
  'boost-ready': [[120, 46, .20, 0, .040], [140, 560, .22, .01, .028], [440, 622, .2, .17, .020]],
  'nitro-extend': [[440, 990, .18, 0, .032]],
  'draft-reward': [[525, 980, .17, 0, .023]],
  'shortcut-entry': [[640, 960, .15, 0, .026], [960, 1200, .18, .09, .021]],
  'tunnel-boost': [[145, 50, .28, 0, .044], [455, 910, .23, .04, .025]],
  halfway: [[698, 698, .13, 0, .040], [880, 880, .15, .08, .036], [1175, 1175, .22, .16, .030]],
  'final-lap': [[590, 590, .15, 0, .030], [885, 885, .25, .13, .027]],
  'objective-invalid': [[385, 240, .23, 0, .030]],
} satisfies Readonly<Record<string, readonly Note[]>>;

// Filtered noise for surface contact, air movement and item effects.
export const FEEDBACK_TEXTURES = {
  'cinematic-ignite': [610, 276, .13, .032],
  'grid-3': [3600, 470, .095, .038],
  'grid-2': [3900, 510, .10, .039],
  'grid-1': [4200, 550, .11, .04],
  go: [2100, 350, .38, .05],
  'freeze-hit': [3900, 1100, .25, .045],
  'freeze-thaw': [5100, 2250, .16, .035],
  'emp-hit': [1850, 460, .22, .043],
  'emp-clear': [1150, 520, .11, .019],
  'recovery-fall': [2600, 580, .64, .047],
  'recovery-reset': [2400, 640, .14, .045],
  'train-crash-contact': [1800, 180, .34, .16],
  'recovery-return': [510, 1850, .23, .035],
  'recovery-touchdown': [820, 160, .16, .041],
} as const;

export const ACQUISITION_SOUNDS = {
  [ACQUISITION_KIND.CAR]: 'acquisition-car',
  [ACQUISITION_KIND.TRACK]: 'acquisition-track',
  [ACQUISITION_KIND.PAINT]: 'acquisition-paint',
  [ACQUISITION_KIND.EQUIPMENT]: 'acquisition-equipment',
  [ACQUISITION_KIND.CLOTHING]: 'acquisition-clothing',
  [ACQUISITION_KIND.ITEM]: 'acquisition-item',
  [ACQUISITION_KIND.MEDAL]: 'acquisition-medal',
  [ACQUISITION_KIND.CURRENCY]: 'acquisition-currency',
} as const satisfies Readonly<Record<AcquisitionKind, keyof typeof FEEDBACK_SOUNDS | 'acquisition-car'>>;

export const STINGERS = new Set([
  'victory', 'achievement-earned', 'tutorial-complete', 'halfway', 'acquisition-track', 'acquisition-medal',
  'acquisition-car', 'acquisition-car-signature', 'acquisition-car-profile',
  'acquisition-car-thrusters', 'acquisition-car-hero',
]);

/** Heavy train strike: reserve all four voices, then layer frame, metal, scrape and resonant thump. */
export function playTrainCrash(intensity: number, voices: number, now: number,
  burst: (from: number, to: number, duration: number, volume: number, at: number) => void,
  tone: (from: number, to: number, duration: number, delay: number, volume: number, type: OscillatorType) => void) {
  if (voices > 20) return;
  const strength = Math.max(.25, Math.min(1, intensity));
  burst(420, 150, .36, .23 * strength, now);
  burst(4200, 720, .27, .20 * strength, now);
  burst(1900, 380, .69, .12 * strength, now + .065);
  tone(112, 43, .31, 0, .11 * strength, 'triangle');
}
