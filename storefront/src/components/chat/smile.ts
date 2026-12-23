const KEY = 'sss-chat-sound';
let ctx: AudioContext | null = null;
let last = -Infinity;

export function soundOn() {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}
export function setSoundOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* private mode: the choice lasts until the page is closed */
  }
}

/**
 * Sofi's smile: a tiny, soft "hee-hee", made in the browser so there is no file to download.
 * Browsers allow sound only after the visitor has clicked or typed on the page; before that this does nothing.
 */
export function smileSound(minGapMs = 4000) {
  if (typeof window === 'undefined' || !soundOn() || !navigator.userActivation?.hasBeenActive) return;
  const now = performance.now();
  if (now - last < minGapMs) return;
  last = now;
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    const out = ctx.createGain();
    out.gain.value = 0.07;
    out.connect(ctx.destination);
    // Three short, light notes, each dipping at the end like a giggle.
    [
      [0, 880, 0.09],
      [0.115, 1047, 0.09],
      [0.23, 1319, 0.2],
    ].forEach(([at, pitch, length]) => {
      const t = ctx!.currentTime + 0.02 + at;
      const voice = ctx!.createOscillator();
      const shimmer = ctx!.createOscillator();
      const env = ctx!.createGain();
      const soft = ctx!.createGain();
      voice.type = 'triangle';
      shimmer.type = 'sine';
      soft.gain.value = 0.25;
      for (const [o, m] of [[voice, 1], [shimmer, 2]] as const) {
        o.frequency.setValueAtTime(pitch * m * 0.92, t);
        o.frequency.exponentialRampToValueAtTime(pitch * m * 1.06, t + length * 0.35);
        o.frequency.exponentialRampToValueAtTime(pitch * m * 0.94, t + length);
        o.start(t);
        o.stop(t + length + 0.05);
      }
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(1, t + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0001, t + length);
      voice.connect(env);
      shimmer.connect(soft).connect(env);
      env.connect(out);
    });
  } catch {
    /* no audio on this device: she just smiles */
  }
}
