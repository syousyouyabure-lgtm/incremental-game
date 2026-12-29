const MUTE_KEY = 'lumber_labyrinth_mute_v1';

let audioCtx: AudioContext | null = null;
let muted = false;

try {
  muted = localStorage.getItem(MUTE_KEY) === '1';
} catch {
  muted = false;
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

function getCtx(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      audioCtx = new AudioCtor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function beep(freq: number, endFreq: number, duration: number, type: OscillatorType, gainAmt: number): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  gain.gain.setValueAtTime(gainAmt, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration);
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
