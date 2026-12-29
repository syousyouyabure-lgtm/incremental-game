import { ADVENTURER_TRAITS, SAVE_KEY, SAVE_VERSION } from './config.ts';
import { createInitialState, syncUnlocks } from './engine.ts';
import type { Adventurer, GameState } from './types.ts';

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function normalizeAdventurers(rawList: unknown): Adventurer[] {
  if (!Array.isArray(rawList)) return [];
  const fallbackTrait = ADVENTURER_TRAITS[ADVENTURER_TRAITS.length - 1];
  return rawList
    .filter((item): item is Record<string, unknown> => isRecord(item) && typeof item.id === 'string')
    .map((item) => {
      const traitRaw = item.trait;
      const trait =
        isRecord(traitRaw) && typeof traitRaw.label === 'string' && isRecord(traitRaw.mult)
          ? (traitRaw as unknown as Adventurer['trait'])
          : fallbackTrait;
      return {
        ...(item as unknown as Adventurer),
        trait,
      };
    });
}

export function mergeSaveWithDefaults(raw: unknown): GameState | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.version !== 'number' || !isRecord(raw.resources) || !isRecord(raw.facilities)) {
    return null;
  }

  const base = createInitialState(typeof raw.createdAt === 'number' ? raw.createdAt : Date.now());
  const next: GameState = {
    ...base,
    version: SAVE_VERSION,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : base.createdAt,
    lastSavedAt: typeof raw.lastSavedAt === 'number' ? raw.lastSavedAt : Date.now(),
    totalPlaySeconds: typeof raw.totalPlaySeconds === 'number' ? raw.totalPlaySeconds : 0,
    totalChops: typeof raw.totalChops === 'number' ? raw.totalChops : 0,
    autoChopTimer: typeof raw.autoChopTimer === 'number' ? raw.autoChopTimer : 0,
    autoChopCount: typeof raw.autoChopCount === 'number' ? raw.autoChopCount : 0,
    nextEntityId: typeof raw.nextEntityId === 'number' ? raw.nextEntityId : 1,
    nextFloatingId: typeof raw.nextFloatingId === 'number' ? raw.nextFloatingId : 1,
    resources: { ...base.resources, ...(raw.resources as Partial<GameState['resources']>) },
    totalEarned: isRecord(raw.totalEarned)
      ? { ...base.totalEarned, ...(raw.totalEarned as Partial<GameState['totalEarned']>) }
      : base.totalEarned,
    facilities: { ...base.facilities, ...(raw.facilities as Partial<GameState['facilities']>) },
    buffs: isRecord(raw.buffs)
      ? { ...base.buffs, ...(raw.buffs as Partial<GameState['buffs']>) }
      : base.buffs,
    visitors: normalizeAdventurers(raw.visitors),
    visitorTimer: typeof raw.visitorTimer === 'number' ? raw.visitorTimer : 0,
    roster: normalizeAdventurers(raw.roster),
    partyIds: Array.isArray(raw.partyIds) ? (raw.partyIds as string[]) : [],
    dungeon: isRecord(raw.dungeon)
      ? {
          ...base.dungeon,
          ...(raw.dungeon as Partial<GameState['dungeon']>),
          floatingTexts: [],
        }
      : base.dungeon,
    unlocked: isRecord(raw.unlocked)
      ? {
          resources: {
            ...base.unlocked.resources,
            ...(isRecord(raw.unlocked.resources)
              ? (raw.unlocked.resources as Partial<GameState['unlocked']['resources']>)
              : {}),
          },
          facilities: {
            ...base.unlocked.facilities,
            ...(isRecord(raw.unlocked.facilities)
              ? (raw.unlocked.facilities as Partial<GameState['unlocked']['facilities']>)
              : {}),
          },
          tabs: {
            ...base.unlocked.tabs,
            ...(isRecord(raw.unlocked.tabs)
              ? (raw.unlocked.tabs as Partial<GameState['unlocked']['tabs']>)
              : {}),
          },
          buyModes: Boolean(raw.unlocked.buyModes),
        }
      : base.unlocked,
  };

  syncUnlocks(next);
  return next;
}

export function saveToStorage(state: GameState): void {
  try {
    state.lastSavedAt = Date.now();
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private mode failures.
  }
}

export function loadFromStorage(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return mergeSaveWithDefaults(parsed);
  } catch {
    return null;
  }
}

export function clearStorage(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore storage failures.
  }
}

export function exportSaveString(state: GameState): string {
  const json = JSON.stringify({ ...state, lastSavedAt: Date.now() });
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function importSaveString(encoded: string): GameState | null {
  try {
    const trimmed = encoded.trim();
    if (!trimmed) return null;
    const binary = atob(trimmed);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed: unknown = JSON.parse(json);
    return mergeSaveWithDefaults(parsed);
  } catch {
    return null;
  }
}
