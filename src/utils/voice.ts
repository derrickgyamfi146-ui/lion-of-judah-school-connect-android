export function speakText(
  text: string,
  options: { rate?: number; onEnd?: () => void; onError?: () => void } = {}
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options.onError?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = options.rate ?? 0.92;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang.toLowerCase().includes('en-gh')) ||
      voices.find((v) => v.lang.toLowerCase().includes('en-gb')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (preferred) {
      utterance.voice = preferred;
    }

    utterance.onend = () => options.onEnd?.();
    utterance.onerror = () => options.onError?.();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    options.onError?.();
    return false;
  }
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
