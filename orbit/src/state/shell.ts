import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type AppId =
  | 'terminal'
  | 'editor'
  | 'agent'
  // Computers: Talk and the machine pages (Playground, VS Code, the Linux desktop, the Windows PC), as
  // tabs of one app.
  | 'computers'
  // Talk, a Computers tab. Asking for it (or one of the machine pages) opens Computers on it.
  | 'ai'
  | 'make'
  // Draw: Live Draw and Flipbook, as tabs of one app.
  | 'draw'
  // The two Draw tabs. Asking for one opens Draw on it (see launch).
  | 'livedraw'
  | 'flipbook'
  | 'store'
  // Movies: soReal, the Lab and the Lab's Writer, as tabs of one app.
  | 'movies'
  // The three Movies tabs. Asking for one opens Movies on it (see launch).
  | 'soreal'
  | 'lab'
  | 'writer'
  // The Style Changer: a product video in a new look.
  | 'style'
  | 'gallery'
  | 'stats'
  | 'settings'
  // Simple (the site's light page) inside an Orbit window.
  | 'simple'
  // Open Studio (the open-source picture and video studio at /open), opened from Orbit.
  | 'openstudio'
  // Full-screen apps that live on the site (Orbit shows their page and opens them).
  | 'playground'
  | 'vscode'
  | 'desktop'
  | 'windows';
/** The tabs of Movies, in order. */
export const MOVIE_TABS = ['soreal', 'lab', 'writer'] as const;
export type MoviesTab = (typeof MOVIE_TABS)[number];
const isMoviesTab = (a: string): a is MoviesTab => (MOVIE_TABS as readonly string[]).includes(a);
/** The tabs of Draw, in order. */
export const DRAW_TABS = ['livedraw', 'flipbook'] as const;
export type DrawTab = (typeof DRAW_TABS)[number];
const isDrawTab = (a: string): a is DrawTab => (DRAW_TABS as readonly string[]).includes(a);
/** The tabs of Computers, in order: Talk first. */
export const COMPUTER_TABS = ['ai', 'playground', 'vscode', 'desktop', 'windows'] as const;
export type ComputersTab = (typeof COMPUTER_TABS)[number];
const isComputersTab = (a: string): a is ComputersTab => (COMPUTER_TABS as readonly string[]).includes(a);

/**
 * Apps that live inside another one now: the Style Changer in Make, soReal, the Lab and the Writer in
 * Movies, Live Draw and Flipbook in Draw, Talk and the machine pages in Computers. Asking for one opens
 * the app it lives in.
 */
export function homeOf(app: AppId): AppId {
  if (app === 'style') return 'make';
  if (isMoviesTab(app)) return 'movies';
  if (isDrawTab(app)) return 'draw';
  if (isComputersTab(app)) return 'computers';
  return app;
}

export type Overlay = null | 'switcher' | 'control-center' | 'index';
export type ThemePref = 'system' | 'dark' | 'light';
export type AccentId = 'indigo' | 'teal' | 'amber' | 'rose' | 'sky';
export type WallpaperId = 'orbit' | 'dusk' | 'aurora' | 'graphite';
/** system = Auto, reduce = Off. */
export type MotionPref = 'system' | 'reduce' | 'full' | 'lite';

export interface Settings {
  theme: ThemePref;
  accent: AccentId;
  wallpaper: WallpaperId;
  /** 0.9 – 1.3 */
  textScale: number;
  motion: MotionPref;
  /** The person chose a Motion level themselves (older saved "Auto" settings are moved to Full once). */
  motionPicked?: boolean;
  terminalFontSize: number;
  /** Show the touch key row above the keyboard in Terminal. */
  terminalKeys: boolean;
  /**
   * Type into a visible text box above the keys (sent on Return) instead of straight into the
   * terminal. Unset = on for phones, off elsewhere.
   */
  terminalTypingBox?: boolean;
  /**
   * Terminal width in columns. Unset/0 = fit the screen. A fixed width (80, 100…) can be wider
   * than the screen: swipe sideways to pan, pinch or "Fit width" to zoom out.
   */
  terminalColumns?: number;
  /** Light and depth follow the phone's tilt (or the mouse). */
  tilt: boolean;
  /** The iPhone motion-sensor permission was given once (it is asked again silently on each visit). */
  tiltGranted?: boolean;
  /** Soft sounds for key moments. Off until you turn it on. */
  sound: boolean;
  /** A short vibration for key moments, where the device allows it. */
  haptics: boolean;
  /** The orb on every screen (tap to talk, hold to ask it to do something). Unset = on. */
  orb?: boolean;
  /** The orb drifts to what matters on screen; false = it stays where you put it. Unset = follows. */
  orbFollow?: boolean;
  /**
   * Quick AI jobs (the orb, writing help, reading the screen) use NVIDIA's free cloud models; heavy
   * work stays on the AI machine. Sends on-screen text and screenshots, never passwords. Unset = on.
   */
  cloudAi?: boolean;
  /** Retired (cloud AI is NVIDIA only). Nothing reads it. */
  cloudPrefer?: string;
  /** Ghost text and rewrites in text boxes (needs cloud AI). Unset = on. */
  writeHelp?: boolean;
  /** Retired (the old NSFW blur switch). Nothing reads it. */
  censor?: boolean;
  /** NSFW pictures and videos: hidden everywhere (unset, 'hide'), or shown blurred until held ('show', "Show NSFW"). Never saved: every visit starts hidden. */
  nsfwView?: 'hide' | 'show';
  /** Seen the first-run "what is simulated" sheet. */
  introSeen: boolean;
}

export interface SplitState {
  /** The user wants code + chat side by side (only honoured where space allows). */
  enabled: boolean;
  left: AppId;
  right: AppId;
  /** Fraction of width given to the left pane, 0.3 – 0.7. */
  ratio: number;
}

interface ShellState {
  /** Apps that are running (mounted). Order = most recent first. Not persisted across reloads. */
  openApps: AppId[];
  /** null = home screen */
  activeApp: AppId | null;
  overlay: Overlay;
  split: SplitState;
  settings: Settings;
  toasts: { id: number; text: string; tone: 'info' | 'error' | 'success' }[];
  /** Goes up each time the Style Changer is asked for: Make opens its "Restyle a video" screen. */
  restyle: number;
  /** The Movies tab on show. Not persisted: Movies opens on soReal unless a tab is asked for. */
  moviesTab: MoviesTab;
  /** The Draw tab on show. Not persisted: Draw opens on Live Draw unless a tab is asked for. */
  drawTab: DrawTab;
  /** The Computers tab on show. Not persisted: Computers opens on Talk unless a tab is asked for. */
  computersTab: ComputersTab;

  /**
   * Open an app. The Style Changer is part of Make now: asking for it opens Make on "Restyle a video".
   * soReal, the Lab and the Writer are tabs of Movies: asking for one opens Movies on that tab. Live
   * Draw and Flipbook are tabs of Draw, Talk and the machine pages tabs of Computers, the same way.
   */
  launch(app: AppId): void;
  goHome(): void;
  closeApp(app: AppId): void;
  setOverlay(overlay: Overlay): void;
  toggleOverlay(overlay: Exclude<Overlay, null>): void;
  setSplit(patch: Partial<SplitState>): void;
  /** Open code + chat side by side and focus it. */
  openSplit(): void;
  updateSettings(patch: Partial<Settings>): void;
  toast(text: string, tone?: 'info' | 'error' | 'success'): void;
  dismissToast(id: number): void;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  accent: 'indigo',
  wallpaper: 'orbit',
  textScale: 1,
  // Full by default: Auto quietly turned animation down on phones in Low Power Mode.
  motion: 'full',
  terminalFontSize: 14,
  terminalKeys: true,
  tilt: true,
  sound: false,
  haptics: false,
  introSeen: false,
};

const DEFAULT_SPLIT: SplitState = { enabled: false, left: 'editor', right: 'agent', ratio: 0.55 };

let toastSeq = 1;

export const useShell = create<ShellState>()(
  persist(
    (set, get) => ({
      openApps: [],
      activeApp: null,
      overlay: null,
      split: DEFAULT_SPLIT,
      settings: DEFAULT_SETTINGS,
      toasts: [],
      restyle: 0,
      moviesTab: 'soreal',
      drawTab: 'livedraw',
      computersTab: 'ai',

      launch(asked) {
        const app = homeOf(asked);
        if (asked === 'style') set({ restyle: get().restyle + 1 });
        if (isMoviesTab(asked)) set({ moviesTab: asked });
        if (isDrawTab(asked)) set({ drawTab: asked });
        if (isComputersTab(asked)) set({ computersTab: asked });
        const { openApps, split } = get();
        // Launching an app that isn't part of the split leaves split view (it stays enabled for later).
        const inSplit = split.enabled && (app === split.left || app === split.right);
        set({
          openApps: [app, ...openApps.filter((a) => a !== app)],
          activeApp: app,
          overlay: null,
          split: inSplit ? split : { ...split, enabled: false },
        });
      },
      goHome() {
        set({ activeApp: null, overlay: null });
      },
      closeApp(app) {
        const { openApps, activeApp, split } = get();
        const rest = openApps.filter((a) => a !== app);
        const splitBroken = split.enabled && (app === split.left || app === split.right);
        set({
          openApps: rest,
          activeApp: activeApp === app ? null : activeApp,
          split: splitBroken ? { ...split, enabled: false } : split,
        });
      },
      setOverlay(overlay) {
        set({ overlay });
      },
      toggleOverlay(overlay) {
        set({ overlay: get().overlay === overlay ? null : overlay });
      },
      setSplit(patch) {
        set({ split: { ...get().split, ...patch } });
      },
      openSplit() {
        const { split, openApps } = get();
        const apps = [split.left, split.right, ...openApps.filter((a) => a !== split.left && a !== split.right)];
        set({ split: { ...split, enabled: true }, openApps: apps, activeApp: split.left, overlay: null });
      },
      updateSettings(patch) {
        set({ settings: { ...get().settings, ...patch } });
      },
      toast(text, tone = 'info') {
        const id = toastSeq++;
        set({ toasts: [...get().toasts, { id, text, tone }] });
        setTimeout(() => get().dismissToast(id), 3200);
      },
      dismissToast(id) {
        set({ toasts: get().toasts.filter((t) => t.id !== id) });
      },
    }),
    {
      name: 'orbit:shell:v1',
      storage: createJSONStorage(() => localStorage),
      // Only preferences persist. Running apps start fresh after a reload.
      // "Show NSFW" never outlives the visit: every time Orbit opens, NSFW is hidden again (a fail-safe).
      partialize: (s) => ({ settings: { ...s.settings, nsfwView: undefined }, split: { ...s.split, enabled: false } }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<ShellState>;
        const split = { ...DEFAULT_SPLIT, ...(p.split ?? {}), enabled: false };
        // Apps that live inside another one now (the Style Changer, the Movies, Draw and Computers tabs): a split
        // saved with one shows the app it lives in.
        split.left = homeOf(split.left);
        split.right = homeOf(split.right);
        if (split.left === split.right) Object.assign(split, { left: DEFAULT_SPLIT.left, right: DEFAULT_SPLIT.right });
        return {
          ...current,
          settings: migrate({ ...DEFAULT_SETTINGS, ...(p.settings ?? {}) }),
          split,
        };
      },
    },
  ),
);

function migrate(s: Settings): Settings {
  const m = s.motion === 'system' && !s.motionPicked ? { ...s, motion: 'full' as const } : s;
  // Orbit 0.5 (MagStyle) is the only look: the old saved look choice ("classic" or "o5") is dropped.
  const { skin: _oldLook, ...rest } = m as Settings & { skin?: unknown };
  return rest;
}

export const APP_ORDER: AppId[] = ['terminal', 'editor', 'agent', 'computers', 'make', 'draw', 'store', 'movies', 'gallery', 'simple', 'openstudio', 'stats', 'settings'];
