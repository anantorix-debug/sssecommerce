'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// The browser's own speech recognition (Chrome, Edge, Safari). Not in TypeScript's DOM types yet.
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
  stop(): void;
}
type RecognitionClass = new () => Recognition;

export const VOICE_LANGS = [
  { code: 'ta-IN', label: 'தமிழ்', name: 'Tamil' },
  { code: 'en-IN', label: 'English', name: 'English' },
] as const;
export type VoiceLang = (typeof VOICE_LANGS)[number]['code'];

const LANG_KEY = 'sss-chat-voice';

const getClass = () => {
  const w = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

const problem = (error: string) =>
  error === 'not-allowed' || error === 'service-not-allowed' ? 'Please allow the microphone in your browser, then tap the mic again.'
  : error === 'no-speech' ? 'I didn’t hear anything. Tap the mic and try again.'
  : error === 'audio-capture' ? 'No microphone was found on this device.'
  : error === 'language-not-supported' ? 'This browser can’t listen in that language.'
  : 'Voice typing isn’t working right now. Please type instead.';

/** Voice typing in Tamil or English. `onText` gets everything heard so far, updated as the person speaks. */
export function useDictation(onText: (heard: string) => void) {
  const [lang, setLangState] = useState<VoiceLang>(() => {
    try {
      return localStorage.getItem(LANG_KEY) === 'en-IN' ? 'en-IN' : 'ta-IN';
    } catch {
      return 'ta-IN';
    }
  });
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const active = useRef<Recognition | null>(null);
  const supported = typeof window !== 'undefined' && Boolean(getClass());

  /** Stops at once and ignores anything still being recognised, so late words can't reappear after sending. */
  const cancel = useCallback(() => {
    const r = active.current;
    active.current = null;
    if (r) {
      r.onresult = r.onerror = r.onend = null;
      r.abort();
    }
    setListening(false);
  }, []);
  useEffect(() => cancel, [cancel]);

  const start = (code: VoiceLang = lang) => {
    const Class = getClass();
    if (!Class) return;
    cancel();
    setError(null);
    const r = new Class();
    r.lang = code;
    r.interimResults = true;
    r.continuous = false; // ends by itself after a pause
    r.onresult = (e) => onText(Array.from(e.results, (x) => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim());
    r.onerror = (e) => e.error !== 'aborted' && setError(problem(e.error));
    r.onend = () => {
      active.current = null;
      setListening(false);
    };
    active.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      cancel();
      setError(problem(''));
    }
  };

  const setLang = (code: VoiceLang) => {
    setLangState(code);
    try {
      localStorage.setItem(LANG_KEY, code);
    } catch {
      /* the choice just isn't remembered */
    }
    if (listening) start(code);
  };

  return { supported, listening, error, lang, setLang, start, stop: () => active.current?.stop(), cancel };
}
