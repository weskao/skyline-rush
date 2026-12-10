import { acquisitionAudioBuffer } from './acquisition-audio.ts';
import { createLoopingNoiseGain, createNoiseBuffer, createTrainNoise } from './audio-noise.ts';
import { audioSessionInterrupted, createAudioContextHealth } from './audio-context-health.ts';
import { FEEDBACK_SOUNDS, FEEDBACK_TEXTURES, STINGERS, playTrainCrash } from './feedback-sounds.ts';
import { musicForMode } from './mode-audio.ts'; import { driftTier } from './drive-rules.ts';
import { createRaceAudioEvents } from './race-audio-events.ts';
import { createParamMixer, writeEngineParams } from './audio-engine-mix.ts';
import { TRACKS, LOOP_STEPS, sprintFactor, pitch } from './music-tracks.ts';

/** @param {(race: any) => number | null} gapWarning */
export function createSound(gapWarning = () => null) {
  let context, oscillator, gain, filter, master, noiseBuffer, thrustGain, windGain, skidGain, train;
  let music, warm, hats, snares, song = null, step = 0, nextStep = 0;
  let opening = false;
  let enabled = false, musicOn = false, hidden = false, current = null;
  // Slider levels map to gain on a squared curve so the lower half of the slider stays audibly useful.
  let effectsLevel = 1, musicLevel = 1, duckUntil = 0, duckFrom = 0, duckRatio = .43, acquisitionDuck = false;
  const voices = new Set();
  const acquisitionVoices = new Map();
  const acquisitionBuffers = new Map();
  const notes = new Map(); // queued music sources → start time, so a song change or mute can drop the ones not yet heard
  const contextHealth = createAudioContextHealth();
  const ignore = () => {};
  // Loading stalls the main thread (shader warm-up ≈ 0.6 s desktop, 1.5 s at 6× CPU) but not the audio thread, so the
  // intro is queued this far ahead before the 3D world exists; update() then continues from nextStep.
  const PRELUDE = 8;
  // Node tests have no document; a browser can show the page again without firing visibilitychange.
  const pageHidden = () => typeof document === 'undefined' ? hidden : document.hidden;
  const foreground = () => !hidden && !pageHidden() && !audioSessionInterrupted();
  const canResume = candidate => context === candidate && (enabled || musicOn) && foreground();
  const running = () => foreground() && contextHealth.isRunning(context);
  const raceEvents = createRaceAudioEvents(), mixer = createParamMixer();
  let engine; // the continuous nodes of the current context, for writeEngineParams

  function track(source, nodes, end, cue = true, at = 0) {
    if (cue) voices.add(source); else notes.set(source, at);
    source.onended = () => { voices.delete(source); acquisitionVoices.delete(source); notes.delete(source); source.disconnect(); nodes.forEach(node => node.disconnect()); };
    source.stop(end);
  }
  function silenceCues() {
    for (const voice of voices) voice.stop();
    voices.clear();
    acquisitionVoices.clear();
    duckUntil = 0;
    acquisitionDuck = false;
  }
  function voice(type, frequency, endFrequency, time, duration, volume, attack, destination, cue = true) {
    const source = context.createOscillator();
    const envelope = context.createGain();
    source.type = type;
    source.frequency.setValueAtTime(frequency, time);
    source.frequency.exponentialRampToValueAtTime(endFrequency, time + duration);
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(volume, time + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    source.connect(envelope).connect(destination);
    source.start(time);
    track(source, [envelope], time + duration + 0.02, cue, time);
    return source;
  }
  function tone(frequency, endFrequency, duration, delay = 0, volume = 0.045, type = 'sine') {
    if (!enabled || voices.size >= 24) return;
    return voice(type, frequency, endFrequency, context.currentTime + delay, duration, volume, 0.008, master);
  }
  function hit(destination, time, duration, volume) {
    const source = context.createBufferSource();
    const envelope = context.createGain();
    source.buffer = noiseBuffer;
    envelope.gain.setValueAtTime(volume, time);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    source.connect(envelope).connect(destination);
    source.start(time, Math.random() * 0.5);
    track(source, [envelope], time + duration + 0.02, false, time);
  }
  // Drops queued notes not yet started (a stale prelude or the old song) so the next one starts now; sounding ones ring out.
  function cutMusic(replaceSong = false) {
    const now = context.currentTime;
    for (const [note, at] of notes) {
      if (at > now || replaceSong) { note.stop(at > now ? undefined : now + .035); notes.delete(note); }
    }
    nextStep = 0;
  }
  // Queues the current song `ahead` seconds; after a stalled frame it resumes from now instead of bursting.
  function schedule(ahead, sprint = 1) {
    const now = context.currentTime, tune = TRACKS[song];
    for (nextStep = Math.max(nextStep, now + 0.03); nextStep < now + ahead; nextStep += 15 / (tune.bpm * sprint), step = (step + 1) % LOOP_STEPS) playStep(tune, step, nextStep);
  }
  // Opening and lobby music can play through a shader-loading stall.
  function prelude() {
    if (!musicOn || (!opening && current && musicForMode(current) !== 'intro')) return;
    const name = opening ? 'opening' : 'intro';
    if (song !== name) { song = name; step = 0; cutMusic(); }
    music.gain.setTargetAtTime(musicLevel * (opening ? .32 : .65), context.currentTime, 0.1);
    mixer.forget(music.gain); // written outside the mixer
    schedule(PRELUDE);
  }
  function playStep(tune, index, time) {
    const bar = Math.floor(index / 16), beat = index % 16, chord = tune.chords[bar % tune.chords.length], sixteenth = 15 / tune.bpm;
    const tokyo = tune === TRACKS.tokyo;
    const note = (type, midi, length, volume, attack, destination = music) => voice(type, pitch(midi), pitch(midi), time, sixteenth * length, volume, attack, destination, false);
    if (beat === 0) chord.slice(1).forEach(midi => note('triangle', midi, 16, 0.022, 0.4));
    if (beat % (tokyo && bar >= 16 && bar < 24 ? 2 : tune.arp) === 0) note(tokyo && beat % 4 !== 0 ? 'triangle' : 'square', chord[1 + (beat / tune.arp) % 3] + 12, tokyo ? .85 : 1.5, 0.012, 0.005);
    if (bar >= tune.enter.bass && tune.bass.includes(beat)) note('sawtooth', chord[0], 1.8, 0.05, 0.01, warm);
    const lead = beat % 2 === 0 && bar >= tune.enter.lead && tune.lead[(bar % tune.chords.length) * 8 + beat / 2];
    if (lead) note(tokyo && bar >= 16 && bar < 24 ? 'triangle' : 'square', lead, tokyo && beat % 4 !== 0 ? 1.6 : 3, 0.02, tokyo ? .008 : .02, warm);
    if (bar < tune.enter.drums) return;
    if (beat % 4 === 0) voice('sine', tokyo && (beat === 0 || beat === 12) ? 190 : 140, 45, time, 0.22, 0.18, 0.004, music, false);
    if (beat === 4 || beat === 12) hit(snares, time, 0.14, 0.07);
    if (beat % 4 === 2) hit(hats, time, 0.045, 0.03);
  }
  // Ring chimes: short and a bit quieter than 'pickup'; a quick train climbs a major scale (up to 5 steps) so six in a row stay musical, not a repeated blip.
  const RING_CLIMB = [0, 2, 4, 5, 7, 9];
  let ringStep = 0, lastRingAt = -Infinity;
  function ring(type) {
    const now = context.currentTime;
    ringStep = now - lastRingAt < 1.2 ? Math.min(ringStep + 1, RING_CLIMB.length - 1) : 0;
    lastRingAt = now;
    const k = 2 ** (RING_CLIMB[ringStep] / 12), t = (hz, to, dur, delay, vol) => tone(hz * k, to * k, dur, delay, vol);
    if (type === 'charge') t(784, 1175, .12, 0, .02);
    else if (type === 'nitro') { t(1047, 1568, .1, 0, .022); t(1568, 2349, .12, .05, .014); }
    else if (type === 'slipstream') t(880, 1320, .16, 0, .018);
    else if (type === 'risk') { t(1175, 1568, .08, 0, .016); t(1568, 2349, .1, .05, .013); t(2349, 2637, .12, .1, .009); }
    else if (type === 'mystery') { t(1319, 1976, .09, 0, .018); t(1976, 1568, .09, .07, .014); }
    else t(988, 1480, .1, 0, .018);
  }
  // Capacity sets the recharge tail; all layers share the existing SFX bus and voice lifecycle.
  function supply(tier) {
    const presets = {
      cell: [880, 1760, .20, 'sine', .028],
      can: [320, 960, .34, 'triangle', .032],
      tank: [150, 600, .52, 'triangle', .038],
      overcharge: [220, 1760, .74, 'sawtooth', .018],
    };
    const [from, to, duration, type, volume] = presets[tier] ?? presets.cell;
    if (!enabled || voices.size > 21) return; // Reserve all three layers within the 24-voice cap.
    const now = context.currentTime;
    voice(type, from, to, now, duration, volume, .006, master);
    tone(from / 4, from / 8, duration * .55, 0, .035);
    filteredBurst(to, from, duration, .025, now);
  }
  function filteredBurst(from, to, duration, volume, now) {
    const source = context.createBufferSource(), band = context.createBiquadFilter(), envelope = context.createGain();
    source.buffer = noiseBuffer;
    band.type = 'bandpass'; band.Q.value = .8;
    band.frequency.setValueAtTime(from, now);
    band.frequency.exponentialRampToValueAtTime(to, now + duration);
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(volume, now + .012);
    envelope.gain.exponentialRampToValueAtTime(.0001, now + duration);
    source.connect(band).connect(envelope).connect(master);
    source.start(now);
    track(source, [band, envelope], now + duration + .02);
  }
  function playAcquisitionLayer(buffer, at) {
    const source = context.createBufferSource(), envelope = context.createGain();
    source.buffer = buffer;
    source.connect(envelope).connect(master);
    source.start(at);
    acquisitionVoices.set(source, envelope);
    const end = buffer.length / buffer.sampleRate;
    track(source, [envelope], at + end);
    return end;
  }
  function cue(name, startAfter = 0) {
    if (name === 'acquisition-stop') {
      for (const [source, envelope] of acquisitionVoices) {
        const now = context.currentTime;
        if (envelope) envelope.gain.setTargetAtTime(0, now, .009);
        source.stop(envelope ? now + .045 : undefined);
        voices.delete(source);
      }
      acquisitionVoices.clear();
      if (acquisitionDuck) duckUntil = 0;
      acquisitionDuck = false;
      return;
    }
    if (!enabled || !running()) return;
    const acquisition = name.startsWith('acquisition-');
    const carPremiere = name === 'acquisition-car' || name.startsWith('acquisition-car-');
    const notes = FEEDBACK_SOUNDS[name.startsWith('acquisition-equipment-') ? 'acquisition-equipment' : name];
    let buffer = acquisitionBuffers.get(name);
    if (acquisition && !buffer) {
      buffer = acquisitionAudioBuffer(context, name);
      if (buffer) acquisitionBuffers.set(name, buffer);
    }
    if (notes || buffer) {
      const texture = FEEDBACK_TEXTURES[name];
      if (voices.size + (notes?.length ?? 0) + Number(!!buffer) + Number(!!texture) > 24) return;
      const end = buffer ? playAcquisitionLayer(buffer, context.currentTime + startAfter) : 0;
      for (const [from, to, duration, delay, volume, type] of notes ?? []) {
        const source = tone(from, to, duration, startAfter + delay, volume, type);
        if (acquisition && source) acquisitionVoices.set(source, null);
      }
      if (texture) filteredBurst(...texture, context.currentTime + startAfter);
      if (STINGERS.has(name)) {
        acquisitionDuck = acquisition;
        duckRatio = carPremiere ? .15 : .43;
        duckFrom = context.currentTime + Math.max(0, startAfter - .05);
        const noteEnd = Math.max(0, ...(notes ?? []).map(([, , duration, delay]) => duration + delay));
        duckUntil = context.currentTime + startAfter + Math.max(end, noteEnd);
      }
      return;
    }
    if (name === 'go') { tone(660, 880, 0.4); tone(990, 1320, 0.4, 0, 0.025); }
    else if (name === 'finish') [523, 659, 784, 1047].forEach((pitch, i) => tone(pitch, pitch, 0.35, i * 0.13));
    else if (name === 'boost' || name === 'whoosh') {
      if (name === 'boost') tone(95, 42, 0.23, 0, 0.045);
      if (enabled && voices.size < 24) {
        const source = context.createBufferSource();
        const band = context.createBiquadFilter(), envelope = context.createGain();
        const now = context.currentTime;
        source.buffer = noiseBuffer; band.type = 'bandpass'; band.Q.value = 0.5;
        band.frequency.setValueAtTime(2400, now); band.frequency.exponentialRampToValueAtTime(650, now + 0.32);
        envelope.gain.setValueAtTime(0, now); envelope.gain.linearRampToValueAtTime(0.1, now + 0.008);
        envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
        source.connect(band).connect(envelope).connect(master); source.start(now);
        track(source, [band, envelope], now + 0.38);
      }
    }
    else if (name === 'lift') tone(260, 900, 0.35, 0, 0.03);
    else if (name === 'near') { tone(880, 1320, 0.12); tone(1320, 1760, 0.18, 0.1); }
    else if (name === 'pickup') { tone(1047, 1568, 0.14, 0, 0.03); tone(1568, 2093, 0.18, 0.07, 0.02); }
    else if (name.startsWith('pickup-')) supply(name.slice(7));
    else if (name.startsWith('ring-')) ring(name.slice(5));
    else if (name === 'rival-pickup') { tone(1047, 1568, 0.14, 0, 0.011); tone(1568, 2093, 0.18, 0.07, 0.007); } // the player's pickup, rival volume
    else if (name === 'rival-nitro') tone(95, 42, 0.23, 0, 0.016); // the boost thump alone, rival volume
    else if (name === 'item-use') { tone(330, 990, .2, 0, .03); tone(660, 1320, .16, .06, .02); }
    else if (name === 'shield-block') { tone(1568, 784, .18, 0, .03); tone(2093, 1047, .14, .03, .02); }
    else if (name === 'item-ready') { tone(1319, 1319, .07, 0, .018); tone(1760, 1760, .09, .08, .018); }
    else if (name === 'low') { tone(440, 330, 0.14); tone(440, 330, 0.14, 0.2); }
    else if (name === 'photo') { tone(1100, 840, .09, 0, .012); }
    else if (name === 'gate-clear') { tone(790, 1185, .16); tone(1185, 1580, .26, .1, .028); }
    else if (name === 'gate-miss') { tone(410, 245, .22); }
    else if (name === 'countdown-urgent') { tone(740, 740, .11); tone(740, 740, .11, .18); }
    else if (name === 'hazard-warning') { tone(360, 300, .14, 0, .03); tone(360, 300, .14, .18, .03); }
    else if (name === 'hazard-clear') { tone(670, 990, .17, 0, .027); }
    else if (name === 'hazard-impact') { tone(260, 115, .24, 0, .03); }
    else if (name === 'combo-up') { tone(660, 880, .13); tone(880, 1320, .19, .11); }
    else if (name === 'combo-break') { tone(480, 230, .2, 0, .028); }
    else if (name === 'clean-landing') { tone(880, 1320, .25); tone(1175, 1760, .29, .08); }
    else if (name === 'chain-land') { tone(95, 42, .2, 0, .04); tone(784, 1568, .22, .03, .028); tone(1175, 2349, .26, .1, .022); }
    else if (name === 'cup-stage') [523, 659, 784].forEach((hz,i) => tone(hz, hz * 1.04, .22, i * .13, .025));
    else if (name === 'stunt-finish') [659, 784, 988].forEach((hz,i) => tone(hz, hz * 1.05, .26, i * .12, .025));
    else if (name === 'mode-failed') { tone(400, 260, .25); tone(320, 205, .28, .15); }
    else if (name === 'pause') tone(520, 220, 0.15);
    else tone(name === 'tick' ? 440 : 720, name === 'tick' ? 440 : 1040, name === 'tick' ? 0.18 : 0.12);
  }
  function impulse(intensity, landing, barrier = false) {
    if (voices.size >= 24) return;
    const source = context.createBufferSource();
    const envelope = context.createGain();
    const lowpass = context.createBiquadFilter();
    source.buffer = noiseBuffer;
    lowpass.type = 'lowpass';
    const now = context.currentTime;
    lowpass.frequency.setValueAtTime(landing ? 180 : barrier ? 2600 : 1400, now);
    lowpass.frequency.exponentialRampToValueAtTime(60, now + 0.3);
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(intensity * (landing ? 0.09 : 0.18), now + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    source.connect(lowpass).connect(envelope).connect(master);
    source.start(now);
    track(source, [lowpass, envelope], now + 0.38);
    tone(landing ? 75 : 130, 38, 0.22, 0, intensity * 0.07);
  }
  function filtered(type, frequency) {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.connect(music);
    return node;
  }
  function open() {
    const tap = navigator.userActivation?.isActive ?? true;
    if (context && tap && !pageHidden() && contextHealth.canRebuild(context)) {
      silenceCues();
      context.close().catch(() => {});
      context = null;
    }
    if (!context) {
      nextStep = 0;
      notes.clear(); // the old context's sources never end
      // iOS mutes web audio while the silent switch is on unless the page asks for media playback.
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* Keep the browser's default session. */ }
      context = new AudioContext();
      contextHealth.reset(context, tap);
      oscillator = context.createOscillator();
      filter = context.createBiquadFilter();
      gain = context.createGain();
      master = context.createGain();
      master.gain.value = enabled ? 1.6 * effectsLevel : 0;
      music = context.createGain();
      music.gain.value = 0;
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.ratio.value = 8;
      master.connect(limiter).connect(context.destination);
      music.connect(limiter);
      oscillator.type = 'sawtooth';
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      gain.gain.value = 0;
      oscillator.connect(filter).connect(gain).connect(master);
      oscillator.start();
      noiseBuffer = createNoiseBuffer(context);
      thrustGain = createLoopingNoiseGain(context, noiseBuffer, master, 950, 'bandpass');
      windGain = createLoopingNoiseGain(context, noiseBuffer, master, 400, 'lowpass');
      skidGain = createLoopingNoiseGain(context, noiseBuffer, master, 2300, 'bandpass');
      train = createTrainNoise(context, noiseBuffer, master);
      warm = filtered('lowpass', 1800);
      hats = filtered('highpass', 7000);
      snares = filtered('bandpass', 1800);
      engine = { oscillator, filter, gain, thrustGain, windGain, skidGain, train, music };
    }
    setHidden(pageHidden(), tap);
  }
  // A 'playback' session keeps iOS playing after the tab or app goes to the background, so stop the clock there.
  function setHidden(next, inGesture = false) {
    hidden = next;
    if (!context || context.state === 'closed') return;
    // Not awaited: before the first user gesture resume() can stay pending; a later gesture retries it.
    if (hidden) { silenceCues(); context.suspend().catch(ignore); }
    else if (!pageHidden() && (inGesture || !audioSessionInterrupted())) context.resume().catch(ignore);
  }
  function fail() {
    enabled = musicOn = false;
    if (master) master.gain.value = 0;
    context?.close().catch(() => {});
    context = null;
  }
  function setEnabled(next, volume = 1) {
    effectsLevel = volume ** 2;
    try {
      if (next) open();
      if (context) {
        enabled = next;
        if (!enabled) silenceCues();
        master.gain.setTargetAtTime(enabled ? 1.6 * effectsLevel : 0, context.currentTime, 0.025);
      }
    } catch { fail(); }
    return enabled;
  }
  function setMusic(next, volume = 1) {
    musicLevel = 2.5 * volume ** 2;
    try {
      if (next) open();
      musicOn = next && !!context;
      if (context && !musicOn) { music.gain.cancelScheduledValues(0); music.gain.setValueAtTime(0, context.currentTime); mixer.forget(music.gain); cutMusic(); }
      if (musicOn) prelude();
    } catch { fail(); }
    return musicOn;
  }
  return {
    cue,
    setGapWarning(next) { gapWarning = next; },
    setOpening(next) {
      if (opening === next) return;
      opening = next;
      if (context && musicOn) { cutMusic(true); song = null; prelude(); }
    },
    // Refill the existing bounded lookahead before the first drawing frame.
    // World setup may already have used part of the initial buffer. Do not
    // unlock a suspended context, restart the song or change user settings.
    primeStartupMusic() {
      if (!musicOn || context?.state !== 'running' || !foreground()) return;
      try { prelude(); } catch { /* Optional warm-up must never block the first game frame. */ }
    },
    refreshOpeningMusic() {
      if (!opening) return;
      contextHealth.retry(context, canResume);
      if (running()) prelude();
    },
    setEnabled,
    setMusic,
    setHidden,
    running,
    diagnostics: () => ({ state: context?.state ?? 'none', hidden, documentHidden: pageHidden(), musicOn, currentTime: context?.currentTime ?? null }),
    update(race, halfwayStarted = false, waitingForScenery = false) {
      const car = race.player;
      current = race;
      contextHealth.retry(context, canResume);
      const audible = enabled && running();
      const { silence, sounds, active, boosting } = raceEvents.update(race, audible,
        race.phase === 'racing' ? gapWarning(race) : null, halfwayStarted, waitingForScenery);
      if (silence) silenceCues();
      for (const sound of sounds) {
        if (typeof sound === 'string') cue(sound);
        else if (sound.train) playTrainCrash(sound.intensity, voices.size, context.currentTime, filteredBurst, tone);
        else impulse(sound.intensity, sound.landing, sound.barrier);
      }
      if (context) {
        const now = context.currentTime;
        const musicMix = opening ? .32 : race.phase === 'paused' ? .25 : active ? .5 : .65;
        // Both off: master and music gains are already 0, so the audio thread has nothing to hear and nothing is written.
        if (enabled || musicOn) writeEngineParams(mixer, engine, car, active, boosting,
          musicOn ? musicLevel * musicMix * (now >= duckFrom && now < duckUntil ? duckRatio : 1) : 0, car.drift ? driftTier(car.drift.time) : 0, now, race);
        const name = !musicOn ? null : opening ? 'opening' : musicForMode(race);
        if (name !== song) { song = name; step = 0; cutMusic(); }
        const urgency = race.mode === 'checkpoint' && race.checkpoint?.timeLeft < 10 ? 1.1 :
          race.mode === 'stunt' && race.stuntLimit - race.elapsed < 20 ? 1.08 : 1;
        const sprint = active && song && song !== 'intro' ? sprintFactor(car.distance, race.length) * urgency : 1;
        if (song) schedule(0.2, sprint);
      }
    },
    dispose() { silenceCues(); context?.close().catch(ignore); context = null; },
  };
}
