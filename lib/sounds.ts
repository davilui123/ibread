const SOUND_PREF_KEY = 'ibread_sound_enabled';
const APP_OPEN_PLAYED_KEY = 'ibread_app_open_sound_played';

let sharedCtx: AudioContext | null = null;
let lastPageTurnAt = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (sharedCtx) {
    if (sharedCtx.state === 'suspended') {
      sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  }
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    sharedCtx = new AudioCtx();
    return sharedCtx;
  } catch {
    return null;
  }
}

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = localStorage.getItem(SOUND_PREF_KEY);
    if (raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SOUND_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // silencioso
  }
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Ruído suavizado (pink-ish) para soar como papel e não chiado digital
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.08 * white) / 1.08;
    data[i] = last * 2.8;
  }
  return buffer;
}

/**
 * Som super sutil de virada de página (~95ms, filtro de papel macio).
 */
export function playPageTurn(): void {
  if (!isSoundEnabled()) return;
  const nowMs = Date.now();
  if (nowMs - lastPageTurnAt < 120) return;
  lastPageTurnAt = nowMs;

  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'suspended') return;

  try {
    const t = ctx.currentTime;
    const dur = 0.095;
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, dur);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1350, t);
    filter.frequency.exponentialRampToValueAtTime(2450, t + dur);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.055, t + 0.022);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t);
    src.stop(t + dur);
  } catch {
    // silencioso
  }
}

/**
 * Som macio de abrir o livro (papel se abrindo + corpo leve).
 */
export function playBookOpen(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const t = ctx.currentTime;
    const dur = 0.2;

    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, dur);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, t);
    filter.frequency.exponentialRampToValueAtTime(1950, t + dur);
    filter.Q.value = 0.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.08, t + 0.055);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t);
    src.stop(t + dur);

    // Toque sutil de capa assentando
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(170, t);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.09);
    oscGain.gain.setValueAtTime(0.0001, t);
    oscGain.gain.linearRampToValueAtTime(0.035, t + 0.015);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  } catch {
    // silencioso
  }
}

/**
 * Som de fechar o livro (capa pousando suavemente).
 */
export function playBookClose(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const t = ctx.currentTime;
    const dur = 0.16;

    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, dur);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, t);
    filter.frequency.exponentialRampToValueAtTime(420, t + dur);
    filter.Q.value = 1.0;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.065, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t);
    src.stop(t + dur);

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, t + 0.03);
    osc.frequency.exponentialRampToValueAtTime(68, t + 0.15);
    oscGain.gain.setValueAtTime(0.0001, t + 0.03);
    oscGain.gain.linearRampToValueAtTime(0.045, t + 0.055);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(t + 0.03);
    osc.stop(t + 0.17);
  } catch {
    // silencioso
  }
}

/**
 * Acorde editorial curto ao abrir o app (toca uma vez por sessão após gesto).
 */
export function playAppOpen(force = false): void {
  if (!isSoundEnabled() || typeof window === 'undefined') return;
  if (!force) {
    try {
      if (sessionStorage.getItem(APP_OPEN_PLAYED_KEY) === '1') return;
      sessionStorage.setItem(APP_OPEN_PLAYED_KEY, '1');
    } catch {
      // segue
    }
  }

  const trigger = () => {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      const t = ctx.currentTime;
      const notes = [392.0, 493.88, 587.33]; // G4, B4, D5 suave
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + idx * 0.045);

        gain.gain.setValueAtTime(0.0001, t + idx * 0.045);
        gain.gain.linearRampToValueAtTime(0.028, t + idx * 0.045 + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.045 + 0.28);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t + idx * 0.045);
        osc.stop(t + idx * 0.045 + 0.3);
      });
    } catch {
      // silencioso
    }
  };

  const ctx = getAudioContext();
  if (ctx && ctx.state === 'running') {
    trigger();
    return;
  }

  const unlock = () => {
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
    const unlockedCtx = getAudioContext();
    unlockedCtx?.resume().then(trigger).catch(() => {});
  };
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
}

/**
 * Pequeno brilho (sparkle) delicado ao desbloquear uma conquista.
 */
export function playAchievementSparkle(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const t = ctx.currentTime;
    const notes = [1046.5, 1318.5, 1568.0, 2093.0]; // C6, E6, G6, C7
    notes.forEach((freq, idx) => {
      const start = t + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.036, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  } catch {
    // silencioso
  }
}
