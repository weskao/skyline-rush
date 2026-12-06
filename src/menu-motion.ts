import { createMotion } from './motion.ts';

export const calmMenuMotion = () => document.body.classList.contains('vfx-comfort') ||
  matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches;

export const menuReturnFrames = (screen: Element): Keyframe[] => [
  { opacity: getComputedStyle(screen).opacity }, { opacity: 0 },
];
export const menuReturnOptions = () => createMotion(calmMenuMotion).motionOptions('fast');
