import { z } from 'zod';

const STORAGE_KEY = 'csaladi-vetelkedo.preferences.v1';

/** `system` follows the operating system's reduced-motion setting. */
export type MotionPreference = 'system' | 'reduced' | 'full';

export type Preferences = Readonly<{
  soundEnabled: boolean;
  /** 0–1 master volume. */
  volume: number;
  motion: MotionPreference;
  highContrast: boolean;
  /** Read round intros aloud when a Hungarian voice exists. Off by default. */
  speechEnabled: boolean;
  /** Show the short game-selection reel before each mixed-session round. */
  showWheel: boolean;
}>;

export const DEFAULT_PREFERENCES: Preferences = {
  soundEnabled: true,
  volume: 0.7,
  motion: 'system',
  highContrast: false,
  speechEnabled: false,
  showWheel: true,
};

/** Every field falls back on its own, so one bad value never discards the other settings. */
const preferencesSchema = z.object({
  soundEnabled: z.boolean().catch(DEFAULT_PREFERENCES.soundEnabled),
  volume: z.number().min(0).max(1).catch(DEFAULT_PREFERENCES.volume),
  motion: z.enum(['system', 'reduced', 'full']).catch(DEFAULT_PREFERENCES.motion),
  highContrast: z.boolean().catch(DEFAULT_PREFERENCES.highContrast),
  speechEnabled: z.boolean().catch(DEFAULT_PREFERENCES.speechEnabled),
  showWheel: z.boolean().catch(DEFAULT_PREFERENCES.showWheel),
});

export function loadPreferences(storage: Storage | null = safeLocalStorage()): Preferences {
  try {
    const serialized = storage?.getItem(STORAGE_KEY);
    if (!serialized) return DEFAULT_PREFERENCES;
    const raw: unknown = JSON.parse(serialized);
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return DEFAULT_PREFERENCES;
    return preferencesSchema.parse({ ...DEFAULT_PREFERENCES, ...raw });
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(
  preferences: Preferences,
  storage: Storage | null = safeLocalStorage(),
): boolean {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(preferences));
    return storage !== null;
  } catch {
    return false;
  }
}

function safeLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
