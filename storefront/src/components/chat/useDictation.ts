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

/** iPhones and iPads hide these switches, so say exactly where they are. (An iPad calls itself a Mac, but has a touch screen.) */
const applePermission = (error: string) => {
  const ua = navigator.userAgent;
  if (!/iPhone|iPad|iPod/.test(ua) && !(/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return null;
  if (error === 'service-not-allowed') return 'Turn on Dictation: Settings → General → Keyboard → Enable Dictation. Then tap the mic again.';
  if (error !== 'not-allowed') return null;
  return /CriOS|FxiOS|EdgiOS/.test(ua)
    ? 'The microphone is blocked. Open your phone’s Settings, choose this browser, and turn on Microphone and Speech Recognition.'
    : 'The microphone is blocked. Tap the menu button in Safari’s address bar → Website Settings → Microphone → Allow. Then reload this page.';
};

const problem = (error: string) =>
  applePermission(error) ? applePermission(error)
  : error === 'not-allowed' || error === 'service-not-allowed' ? 'Please allow the microphone in your browser, then tap the mic again.'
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
