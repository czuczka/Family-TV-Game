/**
 * Optional Hungarian text-to-speech. The game never depends on it: without the Web Speech API or
 * an installed Hungarian voice, every call is a no-op and the setting stays unavailable.
 */
type SpeechApi = Pick<SpeechSynthesis, 'getVoices' | 'speak' | 'cancel'> &
  Partial<Pick<SpeechSynthesis, 'addEventListener' | 'removeEventListener'>>;

function speechApi(): SpeechApi | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  if (typeof window.SpeechSynthesisUtterance !== 'function') return null;
  return window.speechSynthesis;
}

export function findHungarianVoice(
  api: SpeechApi | null = speechApi(),
): SpeechSynthesisVoice | null {
  if (!api) return null;
  try {
    const voices = api.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith('hu'));
    return voices.find((voice) => voice.localService) ?? voices[0] ?? null;
  } catch {
    return null;
  }
}

/** Calls `onChange` whenever the browser's voice list changes (it loads asynchronously). */
export function watchVoices(onChange: () => void, api: SpeechApi | null = speechApi()): () => void {
  if (!api?.addEventListener || !api.removeEventListener) return () => {};
  api.addEventListener('voiceschanged', onChange);
  return () => api.removeEventListener?.('voiceschanged', onChange);
}

export function speakHungarian(text: string, api: SpeechApi | null = speechApi()): boolean {
  const voice = findHungarianVoice(api);
  if (!api || !voice) return false;
  try {
    api.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.95;
    api.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function cancelSpeech(api: SpeechApi | null = speechApi()): void {
  try {
    api?.cancel();
  } catch {
    // Nothing is being spoken.
  }
}
