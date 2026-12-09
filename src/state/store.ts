import { useSyncExternalStore } from 'react';
import { CHARACTERS, CHARACTER_IDS, type CharacterId } from '../data/characters';
import { MODULES, PASS_MARK } from '../data/curriculum';
import type { IambicMode } from '../keyer/IambicKeyer';

export type Theme = 'amber' | 'red';
export type KeyerMode = 'straight' | 'iambic';
export type TtsEngine = 'auto' | 'kokoro' | 'browser';
export type DrillMode = 'copy' | 'send';

export interface Settings {
  theme: Theme;
  keyerMode: KeyerMode;
  /** false = DIT LEFT / DAH RIGHT, true = DAH LEFT / DIT RIGHT */
  paddleSwap: boolean;
  iambicMode: IambicMode;
  keyerWpm: number;
  charWpm: number;
  effWpm: number;
  toneHz: number;
  sidetoneVolume: number;
  tolerance: number;
  adaptive: boolean;
  voiceMuted: boolean;
  ttsEngine: TtsEngine;
  autoLoadKokoro: boolean;
  voices: Record<CharacterId, { voice: string; rate: number }>;
  unlockAll: boolean;
}

export interface LessonProgress {
  copyBest: number;
  sendBest: number;
  copyPassed: boolean;
  sendPassed: boolean;
  completed: boolean;
}

export interface HistoryEntry {
  ts: number;
  lessonId: string;
  mode: DrillMode;
  accuracy: number;
}

export interface AppState {
  settings: Settings;
  progress: Record<string, LessonProgress>;
  history: HistoryEntry[];
}

const KEY = 'osw-base01:v1';
const HISTORY_CAP = 300;

export const DEFAULT_SETTINGS: Settings = {
  theme: 'amber',
  keyerMode: 'straight',
  paddleSwap: false,
  iambicMode: 'B',
  keyerWpm: 15,
  charWpm: 20,
  effWpm: 8,
  toneHz: 650,
  sidetoneVolume: 0.5,
  tolerance: 1.5,
  adaptive: true,
  voiceMuted: false,
  ttsEngine: 'auto',
  autoLoadKokoro: false,
  voices: Object.fromEntries(
    CHARACTER_IDS.map((id) => [id, { voice: CHARACTERS[id].defaultVoice, rate: CHARACTERS[id].defaultRate }]),
  ) as Settings['voices'],
  unlockAll: false,
};

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      return {
        settings: {
          ...DEFAULT_SETTINGS,
          ...parsed.settings,
          voices: { ...DEFAULT_SETTINGS.voices, ...parsed.settings?.voices },
        },
        progress: parsed.progress ?? {},
        history: parsed.history ?? [],
      };
    }
  } catch {
    /* corrupted storage: fall back to defaults */
  }
  return { settings: DEFAULT_SETTINGS, progress: {}, history: [] };
}

let state: AppState = load();
const listeners = new Set<() => void>();

function commit(next: AppState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or unavailable (private mode) */
  }
  listeners.forEach((l) => l());
}

export const store = {
  get: () => state,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  updateSettings(patch: Partial<Settings>) {
    commit({ ...state, settings: { ...state.settings, ...patch } });
  },
  setVoice(id: CharacterId, patch: Partial<{ voice: string; rate: number }>) {
    const voices = { ...state.settings.voices, [id]: { ...state.settings.voices[id], ...patch } };
    commit({ ...state, settings: { ...state.settings, voices } });
  },
  recordResult(lessonId: string, mode: DrillMode, accuracy: number) {
    const prev: LessonProgress = state.progress[lessonId] ?? {
      copyBest: 0,
      sendBest: 0,
      copyPassed: false,
      sendPassed: false,
      completed: false,
    };
    const next: LessonProgress = { ...prev };
    if (mode === 'copy') {
      next.copyBest = Math.max(prev.copyBest, accuracy);
      next.copyPassed = prev.copyPassed || accuracy >= PASS_MARK;
    } else {
      next.sendBest = Math.max(prev.sendBest, accuracy);
      next.sendPassed = prev.sendPassed || accuracy >= PASS_MARK;
    }
    next.completed = next.copyPassed && next.sendPassed;
    const history = [...state.history, { ts: Date.now(), lessonId, mode, accuracy }].slice(-HISTORY_CAP);
    commit({ ...state, progress: { ...state.progress, [lessonId]: next }, history });
  },
  resetProgress() {
    commit({ ...state, progress: {}, history: [] });
  },
};

export function useAppState<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(store.subscribe, () => selector(store.get()));
}

export function isModuleComplete(s: AppState, moduleId: number): boolean {
  const m = MODULES.find((x) => x.id === moduleId);
  return !!m && m.lessons.every((l) => s.progress[l.id]?.completed);
}

export function isModuleUnlocked(s: AppState, moduleId: number): boolean {
  if (moduleId === 0 || s.settings.unlockAll) return true;
  return isModuleComplete(s, moduleId - 1);
}

/** Within a module, lessons unlock sequentially. */
export function isLessonUnlocked(s: AppState, moduleId: number, lessonIndex: number): boolean {
  if (!isModuleUnlocked(s, moduleId)) return false;
  if (lessonIndex === 0 || s.settings.unlockAll) return true;
  const m = MODULES.find((x) => x.id === moduleId)!;
  return !!s.progress[m.lessons[lessonIndex - 1].id]?.completed;
}

export function isLessonIdUnlocked(s: AppState, lessonId: string): boolean {
  for (const m of MODULES) {
    const i = m.lessons.findIndex((l) => l.id === lessonId);
    if (i >= 0) return isLessonUnlocked(s, m.id, i);
  }
  return false;
}

/** The lesson a trainee should pick up next: the first unlocked lesson not yet cleared. */
export function continueLessonId(s: AppState): string | null {
  for (const m of MODULES) {
    for (let i = 0; i < m.lessons.length; i++) {
      if (!s.progress[m.lessons[i].id]?.completed && isLessonUnlocked(s, m.id, i)) return m.lessons[i].id;
    }
  }
  return null;
}

/** The lesson after `lessonId` in curriculum order, if the trainee may open it. */
export function nextUnlockedLessonId(s: AppState, lessonId: string): string | null {
  const all = MODULES.flatMap((m) => m.lessons);
  const next = all[all.findIndex((l) => l.id === lessonId) + 1];
  return next && isLessonIdUnlocked(s, next.id) ? next.id : null;
}
