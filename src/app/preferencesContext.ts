import { createContext, useContext } from 'react';
import { silentAudio, type AudioEngine } from '../services/audio';
import { DEFAULT_PREFERENCES, type Preferences } from '../services/preferences';

export type PreferencesContextValue = Readonly<{
  preferences: Preferences;
  update: (patch: Partial<Preferences>) => void;
  audio: AudioEngine;
  /** Effective setting after combining the preference with the operating system. */
  reducedMotion: boolean;
  fullscreen: Readonly<{ supported: boolean; active: boolean; toggle: () => void }>;
  /** A Hungarian speech-synthesis voice is installed. */
  voiceAvailable: boolean;
}>;

export const PreferencesContext = createContext<PreferencesContextValue>({
  preferences: DEFAULT_PREFERENCES,
  update: () => {},
  audio: silentAudio,
  reducedMotion: false,
  fullscreen: { supported: false, active: false, toggle: () => {} },
  voiceAvailable: false,
});

export function usePreferences(): PreferencesContextValue {
  return useContext(PreferencesContext);
}

/** Keys that never trigger global shortcuts: the host may be typing a guess or a name. */
export function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}
