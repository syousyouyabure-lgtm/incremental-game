const MUTE_KEY = 'lumber_labyrinth_mute_v1';
const SFX_ENABLED_KEY = 'lumber_labyrinth_sfx_enabled_v1';

let audioCtx: AudioContext | null = null;
let muted = false;
let sfxEnabled = true;

try {
  muted = localStorage.getItem(MUTE_KEY) === '1';
  const storedSfx = localStorage.getItem(SFX_ENABLED_KEY);
  sfxEnabled = storedSfx === null ? true : storedSfx === '1';
} catch {
  muted = false;
  sfxEnabled = true;
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(val: boolean): void {
  muted = val;
  try {
    localStorage.setItem(MUTE_KEY, val ? '1' : '0');
  } catch {
    // Ignore storage errors.
  }
}

export function isSfxEnabled(): boolean {
  return sfxEnabled;
}

export function setSfxEnabled(val: boolean): void {
  sfxEnabled = val;
  try {
    localStorage.setItem(SFX_ENABLED_KEY, val ? '1' : '0');
  } catch {
    // Ignore storage errors.
  }
}

export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      audioCtx = new AudioCtor();
    } catch {
      return null;
    }
  }
  return audioCtx;
}

export function unlockAudioContext(): AudioContext | null {
  const ctx = getAudioContext();
  if (!ctx) return null;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function getPlayableSfxCtx(): AudioContext | null {
  if (muted || !sfxEnabled) return null;
  return unlockAudioContext();
}

function beep(
  freq: number,
  endFreq: number,
  duration: number,
  type: OscillatorType,
  gainAmt: number,
  delaySec = 0,
): void {
  const ctx = getPlayableSfxCtx();
  if (!ctx) return;
  const start = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainAmt, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0008, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function playSequence(
  notes: { freq: number; delay: number; dur: number; type?: OscillatorType; gain?: number }[],
): void {
  const ctx = getPlayableSfxCtx();
  if (!ctx) return;
  for (const n of notes) {
    beep(n.freq, n.freq, n.dur, n.type ?? 'triangle', n.gain ?? 0.055, n.delay);
  }
}

export function playChop(): void {
  beep(210, 95, 0.06, 'square', 0.04);
}

export function playBuild(): void {
  beep(330, 520, 0.09, 'triangle', 0.06);
}

export function playRecruit(): void {
  beep(440, 660, 0.12, 'triangle', 0.06);
}

export function playTreasure(): void {
  beep(660, 990, 0.14, 'square', 0.035);
}

export function playClick(): void {
  beep(520, 380, 0.035, 'sine', 0.03);
}

export function playFirstBuildFanfare(): void {
  // G4 -> B4 -> D5 -> G5 ascending chime
  playSequence([
    { freq: 392.0, delay: 0.0, dur: 0.11, type: 'triangle', gain: 0.065 },
    { freq: 493.88, delay: 0.09, dur: 0.11, type: 'triangle', gain: 0.065 },
    { freq: 587.33, delay: 0.18, dur: 0.12, type: 'triangle', gain: 0.07 },
    { freq: 783.99, delay: 0.28, dur: 0.34, type: 'square', gain: 0.04 },
  ]);
}

export function playBossClearFanfare(): void {
  // C5 -> E5 -> G5 -> C6 victory arpeggio
  playSequence([
    { freq: 523.25, delay: 0.0, dur: 0.1, type: 'square', gain: 0.04 },
    { freq: 659.25, delay: 0.08, dur: 0.1, type: 'square', gain: 0.04 },
    { freq: 783.99, delay: 0.16, dur: 0.12, type: 'square', gain: 0.045 },
    { freq: 1046.5, delay: 0.26, dur: 0.42, type: 'square', gain: 0.045 },
    { freq: 523.25, delay: 0.26, dur: 0.42, type: 'triangle', gain: 0.055 },
  ]);
}

export function playDungeonWipeJingle(): void {
  // Gentle descending minor cadence A4 -> G4 -> F4 -> E4
  playSequence([
    { freq: 440.0, delay: 0.0, dur: 0.16, type: 'triangle', gain: 0.055 },
    { freq: 392.0, delay: 0.15, dur: 0.16, type: 'triangle', gain: 0.05 },
    { freq: 349.23, delay: 0.3, dur: 0.18, type: 'triangle', gain: 0.05 },
    { freq: 329.63, delay: 0.46, dur: 0.4, type: 'sine', gain: 0.055 },
  ]);
}
