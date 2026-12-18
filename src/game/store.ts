import { useSyncExternalStore } from 'react';

export type Screen = 'boot' | 'menu' | 'settings' | 'chapters' | 'credits' | 'intro' | 'loading' | 'playing';
export type Overlay = 'none' | 'inventory' | 'doc' | 'safe' | 'dead' | 'chapterEnd' | 'choice' | 'pause';
export type Quality = 'auto' | 'low' | 'medium' | 'high';

export interface Settings {
  quality: Quality;
  sensitivity: number;
  fov: number;
  master: number;
  music: number;
  sfx: number;
  invertY: boolean;
  subtitles: boolean;
  keys: Record<string, string>;
}

export const DEFAULT_KEYS: Record<string, string> = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD',
  run: 'ShiftLeft', crouch: 'KeyC', jump: 'Space', interact: 'KeyE',
  flashlight: 'KeyF', inventory: 'Tab', reload: 'KeyR',
};

export interface InvEntry { id: string; qty: number }
export interface Subtitle { speaker: string; text: string; id: number }

export interface UIState {
  screen: Screen;
  overlay: Overlay;
  settings: Settings;
  touch: boolean;
  hasSave: boolean;
  prompt: string;
  objective: string;
  subtitle: Subtitle | null;
  toast: string;
  health: number;
  stamina: number;
  battery: number;
  flashlightOn: boolean;
  hasFlashlight: boolean;
  hidden: boolean;
  danger: number;      // 0..1 how close the threat is (drives vignette / heartbeat feel)
  awareness: number;   // 0..1 enemy noticing you
  inventory: InvEntry[];
  journal: string[];
  docId: string | null;
  invSelected: string | null;
  fps: number;
  loadingText: string;
  checkpointFlash: number;
  chapterNo: number;
  lockHint: boolean;   // desktop: mouse not captured yet
  fade: number;        // 0..1 black overlay
  fadeSlow: boolean;
  noiseLevel: number;  // 0..1 shown as a small ear icon
  chapterTitle: string | null;
  choiceId: string | null;
  deathText: string;
  endingFlag: string;
  ending5: string;
  captionBars: boolean;
  hurt: number;
  flash: number;
  qualityEff: string;
}

const SETTINGS_KEY = 'bts.settings.v1';

function loadSettings(): Settings {
  const base: Settings = {
    quality: 'auto', sensitivity: 1, fov: 72, master: 0.9, music: 0.8, sfx: 1,
    invertY: false, subtitles: true, keys: { ...DEFAULT_KEYS },
  };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      return { ...base, ...s, keys: { ...DEFAULT_KEYS, ...(s.keys || {}) } };
    }
  } catch { /* ignore */ }
  return base;
}

export const isTouchDevice = (): boolean =>
  typeof window !== 'undefined' &&
  (('ontouchstart' in window) || navigator.maxTouchPoints > 0) &&
  window.matchMedia('(pointer: coarse)').matches;

let state: UIState = {
  screen: 'boot', overlay: 'none', settings: loadSettings(), touch: isTouchDevice(),
  hasSave: !!localStorage.getItem('bts.save.v1'),
  prompt: '', objective: '', subtitle: null, toast: '',
  health: 100, stamina: 100, battery: 100, flashlightOn: false, hasFlashlight: false,
  hidden: false, danger: 0, awareness: 0, inventory: [], journal: [], docId: null, invSelected: null,
  fps: 60, loadingText: '', checkpointFlash: 0, chapterNo: 1, lockHint: false, fade: 0, fadeSlow: false, noiseLevel: 0,
  chapterTitle: null, choiceId: null, deathText: '', endingFlag: '', ending5: '', captionBars: false, hurt: 0, flash: 0, qualityEff: 'medium',
};

const listeners = new Set<() => void>();
export const ui = {
  get: () => state,
  set(p: Partial<UIState>) {
    let changed = false;
    for (const k in p) {
      if ((state as any)[k] !== (p as any)[k]) { changed = true; break; }
    }
    if (!changed) return;
    state = { ...state, ...p };
    listeners.forEach(l => l());
  },
  saveSettings(s: Settings) {
    state = { ...state, settings: s };
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
    listeners.forEach(l => l());
  },
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
};

export function useUI<T>(sel: (s: UIState) => T): T {
  return useSyncExternalStore(ui.subscribe, () => sel(state));
}
