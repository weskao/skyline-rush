import type { FEEDBACK_SOUNDS } from './feedback-sounds.ts';

type Accent = Extract<keyof typeof FEEDBACK_SOUNDS, `cinematic-${string}`>;

/** Sound accents fire only once on a rendered shot change; no future shot is queued. */
export const OPENING_CUES: Readonly<Partial<Record<string, Accent>>> = {
  '01-awakening': 'cinematic-ignite',
  '03-vehicle-reveal': 'cinematic-reveal',
  '05-launch': 'cinematic-launch',
  '07-drift': 'cinematic-drift',
  '08-nitro': 'cinematic-nitro',
  '08b-boost': 'cinematic-launch',
  '09-rocket-flight': 'cinematic-lift',
  '11-logo-reveal': 'cinematic-logo',
  '12-main-menu': 'cinematic-launch',
};
