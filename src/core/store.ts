import type { Evidence, PresetName, Source } from './types';

export interface Settings {
  preset: PresetName;
  volumes: { master: number; ambience: number; effects: number; footsteps: number; cinematic: number };
  sensitivity: number;
  dayLength: number; // real seconds per in-game day
  reducedMotion: boolean;
}

export interface JournalEntry { id: string; dest: string; kind: 'site' | 'knowledge'; title: string; status: Evidence; body: string; note?: string; sources: Source[] }

export interface Save { journal: JournalEntry[]; visited: string[]; settings: Settings }

const KEY = 'devfoundy.timemachine.v1';

/** True when this browser has never saved anything. */
export const firstRun: boolean = (() => { try { return localStorage.getItem(KEY) === null; } catch { return false; } })();

const defaults = (): Save => ({
  journal: [], visited: [],
  settings: {
    preset: 'high',
    volumes: { master: 0.8, ambience: 0.7, effects: 0.8, footsteps: 0.6, cinematic: 0.8 },
    sensitivity: 1,
    dayLength: 600,
    reducedMotion: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  },
});

function load(): Save {
  const base = defaults();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Save> | null;
    if (!raw) return base;
    return {
      journal: Array.isArray(raw.journal) ? raw.journal : [],
      visited: raw.visited ?? [],
      settings: { ...base.settings, ...raw.settings, volumes: { ...base.settings.volumes, ...raw.settings?.volumes } },
    };
  } catch {
    return base; // corrupt or blocked storage: start fresh
  }
}

export const save: Save = load();

export function persist(): void {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode: session-only progress */ }
}

export function record(entry: JournalEntry): boolean {
  if (save.journal.some((e) => e.id === entry.id)) return false;
  save.journal.push(entry);
  persist();
  return true;
}

export function visit(id: string): void {
  if (!save.visited.includes(id)) { save.visited.push(id); persist(); }
}
