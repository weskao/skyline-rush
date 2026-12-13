// Tokyo's train as heard: a Japanese commuter EMU at 90 km/h on a concrete viaduct, synthesized from its real
// mechanics (owner, 2026-12-12). Every layer runs persistently on one bus; tokyo-train-audio.ts decides how loud,
// where and how fast. Built once per AudioContext; no node or buffer per frame.
import { createLoopingNoiseGain } from './audio-noise.ts';
import type { createParamMixer, TargetParam } from './audio-engine-mix.ts';
import type { TrainAudioState } from './tokyo-train-audio.ts';
import { TOKYO_SERVICE_SPEED, TOKYO_TRAIN } from './tokyo-layout.ts';

// A typical Tokyo commuter EMU (E233-class): 860 mm wheels, 7.07:1 gearing, 14-tooth pinion, 4-pole induction motors.
const WHEEL = .86, GEAR = 7.07, PINION = 14, POLE_PAIRS = 2;
const motorRps = (speed: number) => speed / (Math.PI * WHEEL) * GEAR;
/** Traction-motor electrical frequency (Hz): the inverter's buzzing fundamental, 131 Hz at 90 km/h. */
export const tractionMotorHz = (speed: number) => motorRps(speed) * POLE_PAIRS;
/** Gear-mesh whine (Hz), the rising and falling tone of a Japanese EMU: 916 Hz at 90 km/h. */
export const gearMeshHz = (speed: number) => motorRps(speed) * PINION;

// A 20 m car rides on bogies 13.8 m apart with 2.1 m wheelbases; scaled to the drawn car pitch, the wheelbase kept.
const WHEELBASE = 2.1, BOGIE_RATIO = 13.8 / 20;
/** Where each axle of one car sits (m from the car's front): one rail joint hears these four in turn, the ガタンゴトン. */
export function railJointAxles(pitch: number): number[] {
  const front = pitch * (1 - BOGIE_RATIO) / 2, rear = pitch - front;
  return [front - WHEELBASE / 2, front + WHEELBASE / 2, rear - WHEELBASE / 2, rear + WHEELBASE / 2];
}
const LOOP_CARS = 2;
/** The rail buffer is one joint passed by LOOP_CARS cars of the deck train at service speed; playback rate rescales it. */
export const RAIL_LOOP_SECONDS = LOOP_CARS * TOKYO_TRAIN.spacing / TOKYO_SERVICE_SPEED;

/** Rolling roar plus each axle's joint impact (low wheel thump + bright clack); seamless, generated once per context. */
export function createRailBuffer(context: BaseAudioContext) {
  const rate = context.sampleRate, length = Math.round(rate * RAIL_LOOP_SECONDS);
  const buffer = context.createBuffer(1, length, rate), data = buffer.getChannelData(0);
  const hits: { at: number; strength: number }[] = [];
  for (let car = 0; car < LOOP_CARS; car++) for (const axle of railJointAxles(TOKYO_TRAIN.spacing)) {
    hits.push({ at: (car * TOKYO_TRAIN.spacing + axle) / TOKYO_SERVICE_SPEED, strength: .8 + Math.random() * .2 });
  }
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    let sample = (Math.random() * 2 - 1) * .16;
    for (const hit of hits) {
      const dt = (t - hit.at + RAIL_LOOP_SECONDS) % RAIL_LOOP_SECONDS; // wrapped: a hit near the end rings into the start
      if (dt > .12) continue;
      sample += hit.strength * (.8 * Math.sin(2 * Math.PI * 150 * dt) * Math.exp(-dt * 45) + .8 * (Math.random() * 2 - 1) * Math.exp(-dt * 200));
    }
    data[i] = Math.max(-1, Math.min(1, sample));
  }
  return buffer;
}

// Levels at full loudness (8 m or less). The rumble sits above the thrust loop: a train beside the car is the loudest thing.
export const TRAIN_LEVEL = .12;
const MOTOR_LEVEL = .03;

type Panner = { positionX?: TargetParam; positionY?: TargetParam; positionZ?: TargetParam; setPosition?(x: number, y: number, z: number): void };
export interface TrainVoice {
  rumble: { gain: TargetParam }; rail: { gain: TargetParam }; filter: { frequency: TargetParam };
  source: { playbackRate?: TargetParam }; motor: { gain: TargetParam };
  motorTone: { frequency: TargetParam }; gearTone: { frequency: TargetParam };
  /** HRTF: the body's two halves (see TrainAudioState). Else `pan` (stereo), else mono. */
  panners?: readonly [Panner, Panner]; pan?: { pan: TargetParam };
}

function spatialOutput(context: BaseAudioContext, output: AudioNode) {
  const bus = context.createGain();
  if (typeof context.createPanner === 'function') {
    bus.gain.value = .6; // two coherent copies: about the old single-source level when the halves meet
    const panners = [0, 1].map(() => {
      const p = context.createPanner();
      p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.rolloffFactor = 0; // the level is tokyo-train-audio's ramp
      bus.connect(p).connect(output);
      return p;
    }) as [PannerNode, PannerNode];
    return { bus, panners };
  }
  // Stereo is optional on older audio implementations; mono still retains the distance mix.
  const pan = context.createStereoPanner?.();
  bus.connect(pan ?? output);
  if (pan) pan.connect(output);
  return { bus, pan };
}

/** Viaduct body rumble, rail joints and rolling roar, traction motor and gear whine, through a 3D spatial bus. */
export function createTrainVoice(context: BaseAudioContext, noise: AudioBuffer, output: AudioNode) {
  const { bus, panners, pan } = spatialOutput(context, output);
  const rumble = createLoopingNoiseGain(context, noise, bus, 320, 'lowpass');
  const source = context.createBufferSource(), filter = context.createBiquadFilter(), rail = context.createGain();
  source.buffer = createRailBuffer(context); source.loop = true;
  filter.type = 'lowpass'; filter.frequency.value = 500; filter.Q.value = .7; // air absorbs the highs first
  rail.gain.value = 0;
  source.connect(filter).connect(rail).connect(bus);
  source.start();
  const motor = context.createGain(), band = context.createBiquadFilter(), motorTone = context.createOscillator();
  const gearTone = context.createOscillator(), gearLevel = context.createGain();
  motor.gain.value = 0;
  motorTone.type = 'sawtooth'; motorTone.frequency.value = tractionMotorHz(TOKYO_SERVICE_SPEED);
  band.type = 'bandpass'; band.frequency.value = 1000; band.Q.value = 1.2; // the inverter's audible harmonics
  gearTone.type = 'sine'; gearTone.frequency.value = gearMeshHz(TOKYO_SERVICE_SPEED); gearLevel.gain.value = .5;
  motorTone.connect(band).connect(motor); gearTone.connect(gearLevel).connect(motor);
  motor.connect(bus);
  motorTone.start(); gearTone.start();
  return { rumble, rail, filter, source, motor, motorTone, gearTone, panners, pan };
}

function place(mixer: ReturnType<typeof createParamMixer>, p: Panner, x: number, y: number, z: number, now: number) {
  if (p.positionX && p.positionY && p.positionZ) {
    mixer.set(p.positionX, x, .08, now, .05); mixer.set(p.positionY, y, .08, now, .05); mixer.set(p.positionZ, z, .08, now, .05);
  } else p.setPosition?.(x, y, z); // shortcut: pre-2021 Safari sets it unsmoothed, a 1-frame step at most.
}

/** This frame's train targets: level per layer, then Doppler, cadence, bandwidth and position while audible. */
export function writeTrainVoice(mixer: ReturnType<typeof createParamMixer>, n: TrainVoice, s: TrainAudioState, now: number) {
  mixer.set(n.rumble.gain, s.gain * TRAIN_LEVEL, .1, now, .001);
  mixer.set(n.rail.gain, s.gain * (.025 + Math.min(1, s.speed / 45) * .045), .1, now, .001);
  mixer.set(n.motor.gain, s.gain * MOTOR_LEVEL, .1, now, .001);
  if (!s.gain) return;
  mixer.set(n.filter.frequency, s.cutoff * s.rate, .13, now, 8);
  // The joint cadence is the axle spacing passing at this speed: line trains have shorter cars, so they clatter faster.
  const cadence = Math.max(.5, Math.min(2, (s.speed / s.pitch) / (TOKYO_SERVICE_SPEED / TOKYO_TRAIN.spacing)));
  if (n.source.playbackRate) mixer.set(n.source.playbackRate, s.rate * cadence, .1, now, .005);
  mixer.set(n.motorTone.frequency, tractionMotorHz(s.speed) * s.rate, .1, now, .5);
  mixer.set(n.gearTone.frequency, gearMeshHz(s.speed) * s.rate, .1, now, 2);
  if (n.panners) { place(mixer, n.panners[0], s.ax, s.ay, s.az, now); place(mixer, n.panners[1], s.bx, s.by, s.bz, now); }
  else if (n.pan) mixer.set(n.pan.pan, s.pan, .1, now, .01);
}
