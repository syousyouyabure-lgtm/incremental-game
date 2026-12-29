import { getAudioContext, isMuted, unlockAudioContext } from './sfx.ts';
import type { DungeonState, TabId } from './types.ts';

export type BgmTrackId = 'town' | 'dungeon' | 'boss';
export type DrumHit = 'k' | 's' | 'h' | null;

export interface BgmTrackSpec {
  id: BgmTrackId;
  bpm: number;
  steps: number;
  filterCutoff: number;
  leadType: OscillatorType;
  leadGain: number;
  harmonyGain: number;
  arpGain: number;
  bassGain: number;
  drumGain: number;
  lead: ReadonlyArray<number | null>;
  harmony: ReadonlyArray<number | null>;
  arp: ReadonlyArray<number | null>;
  bass: ReadonlyArray<number | null>;
  drums: ReadonlyArray<DrumHit>;
}

const BGM_ENABLED_KEY = 'lumber_labyrinth_bgm_enabled_v1';
const BGM_VOLUME_KEY = 'lumber_labyrinth_bgm_vol_v1';
const MAX_MASTER_GAIN = 0.17;
const SCHEDULER_INTERVAL_MS = 40;
const LOOKAHEAD_SEC = 0.14;

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function getTownBgmTier(townScore: number): 0 | 1 | 2 {
  if (townScore <= 0) return 0;
  if (townScore < 8) return 1;
  return 2;
}

export function selectBgmTrack(
  activeOverlay: TabId | null,
  dungeon: DungeonState,
): BgmTrackId {
  if (activeOverlay !== 'dungeon' || dungeon.status !== 'running') {
    return 'town';
  }
  const floor = dungeon.currentFloor;
  const room = floor ? floor.rooms[floor.currentRoomIndex] : null;
  if (room?.type === 'boss') {
    return 'boss';
  }
  return 'dungeon';
}

// Helper to expand 8-note bars cleanly into exact 64-step loops.
function bars<T>(...groups: ReadonlyArray<ReadonlyArray<T>>): T[] {
  return groups.flat();
}

export const BGM_TRACKS: Record<BgmTrackId, BgmTrackSpec> = {
  // Warm sunny pastoral town theme in C Major (108 BPM)
  // Chords: C | G/B | Am | Em | F | C | Dm | G7
  town: {
    id: 'town',
    bpm: 108,
    steps: 64,
    filterCutoff: 2600,
    leadType: 'square',
    leadGain: 0.22,
    harmonyGain: 0.11,
    arpGain: 0.16,
    bassGain: 0.34,
    drumGain: 0.16,
    lead: bars(
      [72, null, 76, 79, 76, 74, 72, null],
      [74, null, 79, 74, 71, null, 74, null],
      [72, null, 76, 81, 79, 76, 72, null],
      [71, null, 74, 76, 79, null, 76, null],
      [77, null, 76, 72, 69, null, 72, 74],
      [76, null, 79, 76, 72, null, 67, null],
      [74, null, 77, 74, 69, null, 72, 74],
      [74, null, 79, 77, 74, 71, 67, null],
    ),
    harmony: bars(
      [64, null, 67, 72, 67, null, 64, null],
      [67, null, 71, 67, 62, null, 67, null],
      [64, null, 69, 72, 72, 69, 64, null],
      [64, null, 67, 71, 71, null, 67, null],
      [69, null, 69, 65, 65, null, 65, 69],
      [67, null, 72, 67, 64, null, 64, null],
      [65, null, 69, 65, 62, null, 65, 69],
      [67, null, 71, 69, 67, 62, 62, null],
    ),
    arp: bars(
      [60, 64, 67, 72, 67, 64, 60, 64],
      [59, 62, 67, 71, 67, 62, 59, 62],
      [57, 60, 64, 69, 64, 60, 57, 60],
      [55, 59, 64, 67, 64, 59, 55, 59],
      [53, 57, 60, 65, 60, 57, 53, 57],
      [60, 64, 67, 72, 67, 64, 60, 64],
      [50, 53, 57, 62, 57, 53, 50, 57],
      [55, 59, 62, 65, 62, 59, 55, 59],
    ),
    bass: bars(
      [48, null, null, null, 55, null, 52, null],
      [47, null, null, null, 55, null, 50, null],
      [45, null, null, null, 52, null, 48, null],
      [40, null, null, null, 47, null, 43, null],
      [41, null, null, null, 48, null, 45, null],
      [48, null, null, null, 55, null, 52, null],
      [50, null, null, null, 45, null, 50, null],
      [43, null, null, null, 50, null, 47, null],
    ),
    drums: bars(
      ['k', null, 'h', null, 's', null, 'h', null],
      ['k', null, 'h', null, 's', null, 'h', 'h'],
      ['k', null, 'h', null, 's', null, 'h', null],
      ['k', null, 'h', null, 's', null, 'h', null],
      ['k', null, 'h', null, 's', null, 'h', null],
      ['k', null, 'h', null, 's', null, 'h', 'h'],
      ['k', null, 'h', null, 's', null, 'h', null],
      ['k', null, 'h', 'k', 's', null, 's', 'h'],
    ),
  },

  // Heroic retro dungeon crawl in D Minor / Dorian (128 BPM)
  // Chords: Dm | C | Bb | A | Dm | F | Gm | A
  dungeon: {
    id: 'dungeon',
    bpm: 128,
    steps: 64,
    filterCutoff: 3200,
    leadType: 'square',
    leadGain: 0.23,
    harmonyGain: 0.12,
    arpGain: 0.18,
    bassGain: 0.36,
    drumGain: 0.24,
    lead: bars(
      [62, null, 65, 69, 74, null, 72, 69],
      [67, null, 72, 70, 67, null, 64, 67],
      [65, null, 69, 70, 74, null, 70, 65],
      [64, null, 69, 73, 69, null, 64, null],
      [62, 65, 69, 74, 77, null, 74, 69],
      [72, null, 77, 76, 72, null, 69, 72],
      [70, null, 74, 79, 77, 74, 70, null],
      [69, null, 73, 76, 81, 76, 73, null],
    ),
    harmony: bars(
      [57, null, 62, 65, 69, null, 65, 62],
      [60, null, 64, 67, 64, null, 60, null],
      [58, null, 62, 65, 65, null, 62, null],
      [57, null, 61, 64, 61, null, 57, null],
      [57, null, 62, 65, 69, null, 65, 62],
      [65, null, 69, 69, 65, null, 60, null],
      [62, null, 67, 70, 70, 67, 62, null],
      [61, null, 64, 69, 69, null, 64, null],
    ),
    arp: bars(
      [62, 65, 69, 65, 62, 65, 69, 65],
      [60, 64, 67, 64, 60, 64, 67, 64],
      [58, 62, 65, 62, 58, 62, 65, 62],
      [57, 61, 64, 61, 57, 61, 64, 61],
      [62, 65, 69, 74, 69, 65, 62, 65],
      [65, 69, 72, 69, 65, 69, 72, 69],
      [62, 67, 70, 67, 62, 67, 70, 67],
      [61, 64, 69, 64, 61, 64, 69, 64],
    ),
    bass: bars(
      [50, null, 50, 38, 50, null, 45, 50],
      [48, null, 48, 36, 48, null, 43, 48],
      [46, null, 46, 34, 46, null, 41, 46],
      [45, null, 45, 33, 45, null, 40, 45],
      [50, null, 50, 38, 50, null, 45, 50],
      [41, null, 41, 53, 48, null, 45, 48],
      [43, null, 43, 55, 50, null, 46, 50],
      [45, null, 52, 45, 49, null, 52, 45],
    ),
    drums: bars(
      ['k', 'h', 's', 'h', 'k', 'k', 's', 'h'],
      ['k', 'h', 's', 'h', 'k', 'h', 's', 'h'],
      ['k', 'h', 's', 'h', 'k', 'k', 's', 'h'],
      ['k', 'h', 's', 'h', 'k', 'h', 's', 's'],
      ['k', 'h', 's', 'h', 'k', 'k', 's', 'h'],
      ['k', 'h', 's', 'h', 'k', 'h', 's', 'h'],
      ['k', 'h', 's', 'h', 'k', 'k', 's', 'h'],
      ['k', 'h', 's', 'k', 's', 's', 'k', 's'],
    ),
  },

  // Urgent 16-bit boss battle in E Minor (146 BPM)
  // Chords: Em | D | C | B | Em | G | Am | B
  boss: {
    id: 'boss',
    bpm: 146,
    steps: 64,
    filterCutoff: 3500,
    leadType: 'square',
    leadGain: 0.25,
    harmonyGain: 0.14,
    arpGain: 0.2,
    bassGain: 0.4,
    drumGain: 0.3,
    lead: bars(
      [76, 75, 76, 71, 79, null, 78, 76],
      [74, 73, 74, 69, 78, null, 74, 71],
      [72, 71, 72, 67, 76, null, 72, 69],
      [71, null, 75, 78, 83, 78, 75, 71],
      [76, 79, 83, 79, 76, 74, 72, 76],
      [79, null, 83, 81, 79, 74, 71, 74],
      [81, null, 79, 76, 72, 76, 81, null],
      [83, 82, 83, 78, 75, 78, 83, null],
    ),
    harmony: bars(
      [67, null, 67, 64, 71, null, 71, 67],
      [66, null, 66, 62, 69, null, 66, 62],
      [64, null, 64, 60, 67, null, 64, 60],
      [63, null, 66, 71, 75, 71, 66, 63],
      [67, 71, 76, 71, 67, 66, 64, 67],
      [71, null, 74, 74, 71, 67, 62, 67],
      [72, null, 72, 69, 64, 69, 72, null],
      [75, 74, 75, 71, 66, 71, 75, null],
    ),
    arp: bars(
      [64, 67, 71, 67, 64, 67, 71, 67],
      [62, 66, 69, 66, 62, 66, 69, 66],
      [60, 64, 67, 64, 60, 64, 67, 64],
      [59, 63, 66, 63, 59, 63, 66, 63],
      [64, 67, 71, 76, 71, 67, 64, 67],
      [67, 71, 74, 79, 74, 71, 67, 71],
      [69, 72, 76, 81, 76, 72, 69, 72],
      [71, 75, 78, 83, 78, 75, 71, 75],
    ),
    bass: bars(
      [40, 52, 40, 52, 40, 52, 47, 52],
      [38, 50, 38, 50, 38, 50, 45, 50],
      [36, 48, 36, 48, 36, 48, 43, 48],
      [35, 47, 35, 47, 35, 47, 42, 47],
      [40, 52, 40, 52, 47, 40, 43, 47],
      [43, 55, 43, 55, 50, 43, 47, 50],
      [45, 57, 45, 57, 52, 45, 48, 52],
      [47, 59, 47, 59, 47, 47, 50, 47],
    ),
    drums: bars(
      ['k', 'h', 's', 'h', 'k', 'k', 's', 'h'],
      ['k', 'h', 's', 'h', 'k', 'k', 's', 'h'],
      ['k', 'h', 's', 'h', 'k', 'k', 's', 'h'],
      ['k', 'k', 's', 'h', 'k', 's', 's', 'h'],
      ['k', 'h', 's', 'h', 'k', 'k', 's', 'h'],
      ['k', 'h', 's', 'h', 'k', 'k', 's', 'h'],
      ['k', 'h', 's', 'h', 'k', 'k', 's', 'h'],
      ['k', 's', 'k', 's', 'k', 'k', 's', 's'],
    ),
  },
};

let bgmEnabled = true;
let bgmVolume = 0.7;

try {
  const storedEnabled = localStorage.getItem(BGM_ENABLED_KEY);
  bgmEnabled = storedEnabled === null ? true : storedEnabled === '1';
  const storedVol = localStorage.getItem(BGM_VOLUME_KEY);
  if (storedVol !== null) {
    const parsed = Number(storedVol);
    if (Number.isFinite(parsed)) {
      bgmVolume = Math.max(0, Math.min(1, parsed));
    }
  }
} catch {
  bgmEnabled = true;
  bgmVolume = 0.7;
}

export function isBgmEnabled(): boolean {
  return bgmEnabled;
}

export function setBgmEnabled(val: boolean): void {
  bgmEnabled = val;
  try {
    localStorage.setItem(BGM_ENABLED_KEY, val ? '1' : '0');
  } catch {
    // Ignore storage errors.
  }
  syncBgmAudioState();
}

export function getBgmVolume(): number {
  return bgmVolume;
}

export function setBgmVolume(vol: number): void {
  bgmVolume = Math.max(0, Math.min(1, vol));
  try {
    localStorage.setItem(BGM_VOLUME_KEY, String(bgmVolume));
  } catch {
    // Ignore storage errors.
  }
  syncBgmAudioState();
}

// Runtime scheduler state
let unlocked = false;
let suspended = false;
let desiredTrack: BgmTrackId = 'town';
let activeTrack: BgmTrackId = 'town';
let townTier: 0 | 1 | 2 = 0;

let schedulerId: number | null = null;
let stepIndex = 0;
let nextStepTime = 0;

let masterGainNode: GainNode | null = null;
let filterNode: BiquadFilterNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let boundCtx: AudioContext | null = null;

function ensureAudioNodes(ctx: AudioContext): boolean {
  if (boundCtx === ctx && masterGainNode && filterNode && noiseBuffer) {
    return true;
  }
  try {
    masterGainNode = ctx.createGain();
    masterGainNode.gain.setValueAtTime(0.0001, ctx.currentTime);

    filterNode = ctx.createBiquadFilter();
    filterNode.type = 'lowpass';
    filterNode.frequency.setValueAtTime(BGM_TRACKS[activeTrack].filterCutoff, ctx.currentTime);
    filterNode.Q.setValueAtTime(0.7, ctx.currentTime);

    filterNode.connect(masterGainNode);
    masterGainNode.connect(ctx.destination);

    // Pre-allocate short white-noise buffer once for drum hits.
    const length = Math.max(1, Math.floor(ctx.sampleRate * 0.08));
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    boundCtx = ctx;
    return true;
  } catch {
    return false;
  }
}

function getTargetGain(): number {
  if (isMuted() || !bgmEnabled || suspended || !unlocked) return 0;
  return bgmVolume * MAX_MASTER_GAIN;
}

export function syncBgmAudioState(): void {
  const ctx = getAudioContext();
  if (!ctx || !masterGainNode || !filterNode) return;
  const now = ctx.currentTime;
  const target = getTargetGain();
  try {
    masterGainNode.gain.cancelScheduledValues(now);
    masterGainNode.gain.setTargetAtTime(target, now, 0.06);
  } catch {
    // Ignore audio param race errors.
  }
}

function scheduleTone(
  ctx: AudioContext,
  midi: number,
  time: number,
  dur: number,
  type: OscillatorType,
  peakGain: number,
): void {
  if (!filterNode) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(midiToFreq(midi), time);

  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(peakGain, time + 0.012);
  gain.gain.setValueAtTime(peakGain * 0.85, time + Math.max(0.02, dur * 0.55));
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  osc.connect(gain);
  gain.connect(filterNode);
  osc.start(time);
  osc.stop(time + dur + 0.02);
}

function scheduleDrum(
  ctx: AudioContext,
  hit: DrumHit,
  time: number,
  drumGain: number,
): void {
  if (!hit || !filterNode || !noiseBuffer) return;

  if (hit === 'k') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.09);
    gain.gain.setValueAtTime(drumGain * 0.95, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
    osc.connect(gain);
    gain.connect(filterNode);
    osc.start(time);
    osc.stop(time + 0.12);
    return;
  }

  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const band = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  if (hit === 's') {
    band.type = 'bandpass';
    band.frequency.setValueAtTime(1800, time);
    band.Q.setValueAtTime(0.8, time);
    gain.gain.setValueAtTime(drumGain * 0.55, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.075);
    src.connect(band);
    band.connect(gain);
    gain.connect(filterNode);
    src.start(time);
    src.stop(time + 0.08);
  } else {
    band.type = 'highpass';
    band.frequency.setValueAtTime(4200, time);
    gain.gain.setValueAtTime(drumGain * 0.25, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.032);
    src.connect(band);
    band.connect(gain);
    gain.connect(filterNode);
    src.start(time);
    src.stop(time + 0.036);
  }
}

function switchTrackIfNeeded(ctx: AudioContext): void {
  if (desiredTrack === activeTrack) return;
  activeTrack = desiredTrack;
  stepIndex = 0;
  const now = ctx.currentTime;
  const spec = BGM_TRACKS[activeTrack];
  nextStepTime = now + 0.12;
  if (filterNode) {
    filterNode.frequency.setTargetAtTime(spec.filterCutoff, now, 0.12);
  }
  if (masterGainNode) {
    const target = getTargetGain();
    try {
      masterGainNode.gain.cancelScheduledValues(now);
      masterGainNode.gain.setTargetAtTime(0.0001, now, 0.04);
      masterGainNode.gain.setTargetAtTime(target, now + 0.12, 0.08);
    } catch {
      // Ignore audio param race errors.
    }
  }
}

function scheduleTick(): void {
  if (typeof window === 'undefined') return;
  const ctx = getAudioContext();
  if (!ctx || !unlocked || suspended || isMuted() || !bgmEnabled) return;
  if (ctx.state !== 'running') return;
  if (!ensureAudioNodes(ctx)) return;

  switchTrackIfNeeded(ctx);

  const spec = BGM_TRACKS[activeTrack];
  const stepDur = 60 / spec.bpm / 2; // 8th-note steps

  if (nextStepTime < ctx.currentTime - 0.25) {
    nextStepTime = ctx.currentTime + 0.05;
  }

  while (nextStepTime < ctx.currentTime + LOOKAHEAD_SEC) {
    const idx = stepIndex % spec.steps;
    const isTown = activeTrack === 'town';

    const leadNote = spec.lead[idx];
    if (leadNote !== null && leadNote !== undefined) {
      scheduleTone(ctx, leadNote, nextStepTime, stepDur * 1.45, spec.leadType, spec.leadGain);
    }

    const arpNote = spec.arp[idx];
    if (arpNote !== null && arpNote !== undefined) {
      scheduleTone(ctx, arpNote, nextStepTime, stepDur * 0.92, 'triangle', spec.arpGain);
    }

    const bassNote = spec.bass[idx];
    if (bassNote !== null && bassNote !== undefined && (!isTown || townTier >= 1)) {
      scheduleTone(ctx, bassNote, nextStepTime, stepDur * 1.5, 'triangle', spec.bassGain);
    }

    const harmonyNote = spec.harmony[idx];
    if (harmonyNote !== null && harmonyNote !== undefined && (!isTown || townTier >= 2)) {
      scheduleTone(ctx, harmonyNote, nextStepTime, stepDur * 1.25, 'square', spec.harmonyGain);
    }

    const drumHit = spec.drums[idx];
    if (drumHit && (!isTown || townTier >= 2)) {
      scheduleDrum(ctx, drumHit, nextStepTime, spec.drumGain);
    }

    nextStepTime += stepDur;
    stepIndex = (stepIndex + 1) % spec.steps;
  }
}

export function setBgmDesiredState(track: BgmTrackId, nextTownTier: 0 | 1 | 2): void {
  desiredTrack = track;
  townTier = nextTownTier;
  const ctx = getAudioContext();
  if (ctx && unlocked && masterGainNode && filterNode) {
    switchTrackIfNeeded(ctx);
  }
}

export function unlockAndStartBgm(): void {
  if (typeof window === 'undefined') return;
  const ctx = unlockAudioContext();
  if (!ctx) return;
  unlocked = true;
  if (!ensureAudioNodes(ctx)) return;
  if (nextStepTime <= ctx.currentTime) {
    nextStepTime = ctx.currentTime + 0.05;
  }
  if (schedulerId === null) {
    schedulerId = window.setInterval(scheduleTick, SCHEDULER_INTERVAL_MS);
  }
  syncBgmAudioState();
}

export function setBgmSuspended(isSuspended: boolean): void {
  suspended = isSuspended;
  syncBgmAudioState();
}

export function stopBgm(): void {
  if (schedulerId !== null && typeof window !== 'undefined') {
    window.clearInterval(schedulerId);
    schedulerId = null;
  }
  const ctx = getAudioContext();
  if (ctx && masterGainNode) {
    try {
      masterGainNode.gain.cancelScheduledValues(ctx.currentTime);
      masterGainNode.gain.setValueAtTime(0.0001, ctx.currentTime);
    } catch {
      // Ignore audio param race errors.
    }
  }
}
