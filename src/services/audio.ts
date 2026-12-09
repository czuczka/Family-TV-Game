/**
 * Original sound cues synthesized at runtime with the Web Audio API: no audio files, so there is
 * nothing to license. The context is created only on the first user gesture (`unlock`), so the
 * browser autoplay policy is respected and nothing plays before someone interacts.
 */
export type SoundCue =
  | 'start'
  | 'reveal'
  | 'award'
  | 'tick'
  | 'match'
  | 'strike'
  | 'fanfare'
  | 'test';

type Note = Readonly<{
  /** Hz. */
  freq: number;
  /** Seconds after the cue starts. */
  at: number;
  /** Seconds. */
  dur: number;
  type?: OscillatorType;
  gain?: number;
}>;

const CUES: Readonly<Record<SoundCue, readonly Note[]>> = {
  start: [
    { freq: 523.25, at: 0, dur: 0.12 },
    { freq: 783.99, at: 0.11, dur: 0.2 },
  ],
  reveal: [
    { freq: 392, at: 0, dur: 0.1, type: 'triangle' },
    { freq: 523.25, at: 0.09, dur: 0.1, type: 'triangle' },
    { freq: 659.25, at: 0.18, dur: 0.1, type: 'triangle' },
    { freq: 1046.5, at: 0.27, dur: 0.32, type: 'triangle' },
  ],
  award: [
    { freq: 880, at: 0, dur: 0.08, type: 'square', gain: 0.35 },
    { freq: 1318.5, at: 0.07, dur: 0.18, type: 'square', gain: 0.35 },
  ],
  tick: [{ freq: 1000, at: 0, dur: 0.05, type: 'square', gain: 0.25 }],
  match: [
    { freq: 659.25, at: 0, dur: 0.1, type: 'triangle' },
    { freq: 987.77, at: 0.09, dur: 0.22, type: 'triangle' },
  ],
  strike: [
    { freq: 180, at: 0, dur: 0.35, type: 'sawtooth', gain: 0.4 },
    { freq: 140, at: 0, dur: 0.35, type: 'sawtooth', gain: 0.4 },
  ],
  fanfare: [
    { freq: 523.25, at: 0, dur: 0.14, type: 'triangle' },
    { freq: 659.25, at: 0.14, dur: 0.14, type: 'triangle' },
    { freq: 783.99, at: 0.28, dur: 0.14, type: 'triangle' },
    { freq: 1046.5, at: 0.42, dur: 0.5, type: 'triangle' },
    { freq: 783.99, at: 0.42, dur: 0.5, type: 'sine', gain: 0.5 },
  ],
  test: [
    { freq: 659.25, at: 0, dur: 0.12 },
    { freq: 880, at: 0.12, dur: 0.2 },
  ],
};

export type AudioEngine = Readonly<{
  /** True when the browser offers Web Audio; otherwise every call is a silent no-op. */
  supported: boolean;
  /** Call from a user gesture: creates or resumes the audio context. */
  unlock: () => void;
  play: (cue: SoundCue) => void;
  /** Stops every cue that is still sounding, e.g. when a round ends or the game pauses. */
  stopAll: () => void;
  setVolume: (volume: number) => void;
  setEnabled: (enabled: boolean) => void;
  /** Number of cues currently sounding; for tests and diagnostics. */
  activeCount: () => number;
}>;

type ContextFactory = () => AudioContext;

function defaultFactory(): ContextFactory | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return Ctor ? () => new Ctor() : null;
}

const PEAK_GAIN = 0.22;

export function createAudioEngine(factory: ContextFactory | null = defaultFactory()): AudioEngine {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let volume = 0.7;
  let enabled = true;
  const active = new Set<OscillatorNode>();

  const unlock = () => {
    if (!factory) return;
    try {
      if (!context) {
        context = factory();
        master = context.createGain();
        master.gain.value = volume;
        master.connect(context.destination);
      }
      if (context.state === 'suspended') void context.resume().catch(() => {});
    } catch {
      // Audio is optional: a failing context leaves the game silent, never broken.
      context = null;
      master = null;
    }
  };

  const stopAll = () => {
    for (const oscillator of active) {
      try {
        oscillator.stop();
        oscillator.disconnect();
      } catch {
        // Already stopped.
      }
    }
    active.clear();
  };

  const play = (cue: SoundCue) => {
    if (!enabled || volume <= 0 || !context || !master || context.state !== 'running') return;
    try {
      const start = context.currentTime + 0.01;
      for (const note of CUES[cue]) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const begin = start + note.at;
        const end = begin + note.dur;
        const peak = PEAK_GAIN * (note.gain ?? 1);
        oscillator.type = note.type ?? 'sine';
        oscillator.frequency.value = note.freq;
        gain.gain.setValueAtTime(0.0001, begin);
        gain.gain.exponentialRampToValueAtTime(peak, begin + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, end);
        oscillator.connect(gain);
        gain.connect(master);
        oscillator.onended = () => {
          active.delete(oscillator);
          gain.disconnect();
        };
        active.add(oscillator);
        oscillator.start(begin);
        oscillator.stop(end + 0.02);
      }
    } catch {
      // A single failed cue must never interrupt the game.
    }
  };

  return {
    supported: factory !== null,
    unlock,
    play,
    stopAll,
    setVolume: (next) => {
      volume = Math.min(1, Math.max(0, next));
      if (master && context) master.gain.setValueAtTime(volume, context.currentTime);
    },
    setEnabled: (next) => {
      enabled = next;
      if (!next) stopAll();
    },
    activeCount: () => active.size,
  };
}

/** Silent engine for tests and environments without Web Audio. */
export const silentAudio: AudioEngine = createAudioEngine(null);
