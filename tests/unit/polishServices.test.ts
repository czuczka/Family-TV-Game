import { createAudioEngine, silentAudio } from '../../src/services/audio';
import { isFullscreenSupported, toggleFullscreen } from '../../src/services/fullscreen';
import {
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
} from '../../src/services/preferences';
import { cancelSpeech, findHungarianVoice, speakHungarian } from '../../src/services/speech';

const PREFS_KEY = 'csaladi-vetelkedo.preferences.v1';

describe('preferences', () => {
  beforeEach(() => localStorage.clear());

  it('starts from defaults and survives a reload', () => {
    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
    const changed = { ...DEFAULT_PREFERENCES, soundEnabled: false, volume: 0.3, motion: 'reduced' };
    expect(savePreferences(changed as typeof DEFAULT_PREFERENCES)).toBe(true);
    expect(loadPreferences()).toEqual(changed);
  });

  it('falls back to defaults for corrupt or foreign data', () => {
    for (const raw of ['{oops', 'null', '[]', '42', '"text"']) {
      localStorage.setItem(PREFS_KEY, raw);
      expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
    }
  });

  it('keeps valid fields when only some values are invalid', () => {
    localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({ soundEnabled: false, volume: 7, motion: 'wild', highContrast: 'yes' }),
    );
    expect(loadPreferences()).toEqual({ ...DEFAULT_PREFERENCES, soundEnabled: false });
  });

  it('never throws when storage is unavailable', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
    } as unknown as Storage;
    expect(loadPreferences(broken)).toEqual(DEFAULT_PREFERENCES);
    expect(savePreferences(DEFAULT_PREFERENCES, broken)).toBe(false);
    expect(loadPreferences(null)).toEqual(DEFAULT_PREFERENCES);
  });
});

function fakeAudio(state: AudioContextState = 'running') {
  const contexts: Array<{ resume: ReturnType<typeof vi.fn> }> = [];
  const oscillators: Array<{ start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }> =
    [];
  const param = () => ({
    value: 1,
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  });
  const factory = () => {
    const context = {
      state,
      currentTime: 0,
      destination: {},
      resume: vi.fn(() => Promise.resolve()),
      createGain: () => ({ gain: param(), connect: vi.fn(), disconnect: vi.fn() }),
      createOscillator: () => {
        const oscillator = {
          type: 'sine',
          frequency: { value: 0 },
          connect: vi.fn(),
          disconnect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
          onended: null,
        };
        oscillators.push(oscillator);
        return oscillator;
      },
    };
    contexts.push(context);
    return context as unknown as AudioContext;
  };
  return { factory, contexts, oscillators };
}

describe('audio engine', () => {
  it('stays silent until a user gesture unlocks it', () => {
    const fake = fakeAudio();
    const audio = createAudioEngine(fake.factory);
    audio.play('reveal');
    expect(fake.contexts).toHaveLength(0);
    expect(fake.oscillators).toHaveLength(0);

    audio.unlock();
    audio.unlock();
    expect(fake.contexts).toHaveLength(1);
    audio.play('reveal');
    expect(fake.oscillators.length).toBeGreaterThan(0);
    expect(audio.activeCount()).toBe(fake.oscillators.length);
  });

  it('does not play when muted or at zero volume, and muting stops running cues', () => {
    const fake = fakeAudio();
    const audio = createAudioEngine(fake.factory);
    audio.unlock();
    audio.play('fanfare');
    expect(audio.activeCount()).toBeGreaterThan(0);

    audio.setEnabled(false);
    expect(audio.activeCount()).toBe(0);
    const before = fake.oscillators.length;
    audio.play('fanfare');
    expect(fake.oscillators).toHaveLength(before);

    audio.setEnabled(true);
    audio.setVolume(0);
    audio.play('fanfare');
    expect(fake.oscillators).toHaveLength(before);
  });

  it('stopAll silences every sounding cue', () => {
    const fake = fakeAudio();
    const audio = createAudioEngine(fake.factory);
    audio.unlock();
    audio.play('start');
    audio.play('tick');
    audio.stopAll();
    expect(audio.activeCount()).toBe(0);
    // Each oscillator got its scheduled stop plus the immediate stop.
    for (const oscillator of fake.oscillators) expect(oscillator.stop).toHaveBeenCalledTimes(2);
  });

  it('skips cues while the browser keeps the context suspended', () => {
    const fake = fakeAudio('suspended');
    const audio = createAudioEngine(fake.factory);
    audio.unlock();
    expect(fake.contexts[0].resume).toHaveBeenCalled();
    audio.play('reveal');
    expect(fake.oscillators).toHaveLength(0);
  });

  it('is a harmless no-op without Web Audio or when the context fails', () => {
    expect(silentAudio.supported).toBe(false);
    expect(() => {
      silentAudio.unlock();
      silentAudio.play('reveal');
      silentAudio.stopAll();
    }).not.toThrow();

    const failing = createAudioEngine(() => {
      throw new Error('no device');
    });
    expect(() => {
      failing.unlock();
      failing.play('award');
    }).not.toThrow();
  });
});

describe('fullscreen', () => {
  it('reports unsupported browsers and never throws', async () => {
    const unsupported = { fullscreenEnabled: false, documentElement: {} } as unknown as Document;
    expect(isFullscreenSupported(unsupported)).toBe(false);
    await expect(toggleFullscreen(unsupported)).resolves.toBe(false);
  });

  it('enters fullscreen and survives a refused request', async () => {
    const request = vi.fn(() => Promise.resolve());
    const doc = {
      fullscreenEnabled: true,
      fullscreenElement: null,
      documentElement: { requestFullscreen: request },
    } as unknown as Document;
    await expect(toggleFullscreen(doc)).resolves.toBe(true);
    expect(request).toHaveBeenCalled();

    request.mockImplementationOnce(() => Promise.reject(new Error('denied')));
    await expect(toggleFullscreen(doc)).resolves.toBe(false);
  });
});

describe('Hungarian speech', () => {
  const voice = (lang: string, localService = true) =>
    ({ lang, localService, name: lang }) as SpeechSynthesisVoice;

  beforeEach(() => {
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        voice: SpeechSynthesisVoice | null = null;
        lang = '';
        rate = 1;
        constructor(public text: string) {}
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is unavailable without a Hungarian voice', () => {
    const api = { getVoices: () => [voice('en-US')], speak: vi.fn(), cancel: vi.fn() };
    expect(findHungarianVoice(api)).toBeNull();
    expect(speakHungarian('Szia', api)).toBe(false);
    expect(api.speak).not.toHaveBeenCalled();
    expect(findHungarianVoice(null)).toBeNull();
    expect(() => cancelSpeech(null)).not.toThrow();
  });

  it('speaks with a Hungarian voice when one is installed', () => {
    const hungarian = voice('hu-HU');
    const api = { getVoices: () => [voice('en-GB'), hungarian], speak: vi.fn(), cancel: vi.fn() };
    expect(speakHungarian('Következik a Pixeltipp', api)).toBe(true);
    expect(api.cancel).toHaveBeenCalled();
    expect(api.speak).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'Következik a Pixeltipp', voice: hungarian }),
    );
  });
});
