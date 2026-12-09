import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createAudioEngine, type AudioEngine } from '../services/audio';
import { isFullscreen, isFullscreenSupported, toggleFullscreen } from '../services/fullscreen';
import { loadPreferences, savePreferences, type Preferences } from '../services/preferences';
import { findHungarianVoice, watchVoices } from '../services/speech';
import {
  isTypingTarget,
  PreferencesContext,
  type PreferencesContextValue,
} from './preferencesContext';

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => matchMediaSafe(query)?.matches ?? false);
  useEffect(() => {
    const list = matchMediaSafe(query);
    if (!list) return;
    const onChange = () => setMatches(list.matches);
    list.addEventListener?.('change', onChange);
    return () => list.removeEventListener?.('change', onChange);
  }, [query]);
  return matches;
}

function matchMediaSafe(query: string): MediaQueryList | null {
  try {
    return typeof window.matchMedia === 'function' ? window.matchMedia(query) : null;
  } catch {
    return null;
  }
}

export function PreferencesProvider({
  children,
  audio: providedAudio,
}: Readonly<{ children: ReactNode; audio?: AudioEngine }>) {
  const [preferences, setPreferences] = useState<Preferences>(loadPreferences);
  const [audio] = useState<AudioEngine>(() => providedAudio ?? createAudioEngine());
  const systemReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const reducedMotion =
    preferences.motion === 'reduced' || (preferences.motion === 'system' && systemReduced);
  const [fullscreenActive, setFullscreenActive] = useState(() => isFullscreen());
  const [voiceAvailable, setVoiceAvailable] = useState(() => findHungarianVoice() !== null);
  const fullscreenSupported = useMemo(() => isFullscreenSupported(), []);

  const update = useCallback((patch: Partial<Preferences>) => {
    setPreferences((current) => {
      const next = { ...current, ...patch };
      savePreferences(next);
      return next;
    });
  }, []);

  useEffect(() => {
    audio.setEnabled(preferences.soundEnabled);
    audio.setVolume(preferences.volume);
  }, [audio, preferences.soundEnabled, preferences.volume]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.motion = reducedMotion ? 'reduced' : 'full';
    root.dataset.contrast = preferences.highContrast ? 'high' : 'normal';
  }, [preferences.highContrast, reducedMotion]);

  useEffect(() => {
    const onChange = () => setFullscreenActive(isFullscreen());
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => watchVoices(() => setVoiceAvailable(findHungarianVoice() !== null)), []);

  const toggle = useCallback(() => {
    void toggleFullscreen().then(setFullscreenActive);
  }, []);

  useEffect(() => {
    // Audio may only start after a user gesture; any click or key press unlocks it.
    const unlock = () => audio.unlock();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      const key = event.key.toLowerCase();
      if (key === 'm') {
        setPreferences((current) => {
          const next = { ...current, soundEnabled: !current.soundEnabled };
          savePreferences(next);
          return next;
        });
      } else if (key === 'f' && fullscreenSupported) {
        toggle();
      }
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [audio, fullscreenSupported, toggle]);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      preferences,
      update,
      audio,
      reducedMotion,
      fullscreen: { supported: fullscreenSupported, active: fullscreenActive, toggle },
      voiceAvailable,
    }),
    [
      audio,
      fullscreenActive,
      fullscreenSupported,
      preferences,
      reducedMotion,
      toggle,
      update,
      voiceAvailable,
    ],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}
