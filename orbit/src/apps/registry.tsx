import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { AppId } from '../state/shell';
import type { IconName } from '../ui/Icon';
import { AppArt } from '../ui/AppArt';
import type { AppProps } from './types';

// Each app is its own download (CodeMirror and xterm are large), fetched the first time it opens.
// preloadApps() fetches them in the background once Orbit has started, so later opens are instant.
// Orbit is deployed often: a page from before a deploy asks for app code that no longer exists (a
// 404 or a failed fetch). The first time that happens, reload once so the page matches the deploy;
// if it still fails after that, the app's own "couldn't load" message shows.
function fresh<T>(load: () => Promise<T>): () => Promise<T> {
  return () =>
    load().catch((err: unknown) => {
      const key = 'orbit:reloaded-for-chunk';
      let reloaded = false;
      try {
        reloaded = sessionStorage.getItem(key) === location.href;
        if (!reloaded) sessionStorage.setItem(key, location.href);
      } catch {
        /* storage blocked: just fail */
      }
      if (!reloaded && typeof location !== 'undefined' && /fetch|import|load|module/i.test(String((err as Error)?.message || err))) {
        location.reload();
        return new Promise<T>(() => {}); // the page is going away
      }
      throw err;
    });
}

const raw: Record<AppId, () => Promise<{ default: ComponentType<AppProps> }>> = {
  terminal: () => import('./terminal/TerminalApp'),
  editor: () => import('./editor/EditorApp'),
  agent: () => import('./agent/AgentApp'),
  ai: () => import('./ai/AiApp'),
  make: () => import('./make/MakeApp'),
  livedraw: () => import('./livedraw/LiveDrawApp'),
  flipbook: () => import('./flipbook/FlipbookApp'),
  store: () => import('./store/StoreApp'),
  movies: () => import('./movies/MoviesApp'),
  draw: () => import('./draw/DrawApp'),
  computers: () => import('./computers/ComputersApp'),
  soreal: () => import('./soreal/SoRealApp'),
  writer: () => import('./writer/WriterApp'),
  style: () => import('./style/StyleApp'),
  lab: () => import('./lab/LabApp'),
  gallery: () => import('./gallery/GalleryApp'),
  simple: () => import('./simple/SimpleApp'),
  openstudio: () => import('./simple/OpenStudioApp'),
  stats: () => import('./stats/StatsApp'),
  settings: () => import('./settings/SettingsApp'),
  playground: () => import('./portal/PortalApp').then((m) => ({ default: m.PlaygroundApp })),
  vscode: () => import('./portal/PortalApp').then((m) => ({ default: m.VsCodeApp })),
  desktop: () => import('./portal/PortalApp').then((m) => ({ default: m.DesktopApp })),
  windows: () => import('./portal/PortalApp').then((m) => ({ default: m.WindowsApp })),
};

const loaders = Object.fromEntries(Object.entries(raw).map(([id, load]) => [id, fresh(load)])) as typeof raw;

/** Quietly, and never with a reload: a failed preload only means the app downloads when opened. */
export function preloadApps() {
  Object.values(raw).forEach((load) => void load().catch(() => {}));
}

export interface AppMeta {
  id: AppId;
  name: string;
  /** Short accessible description used in the dock/home labels. */
  description: string;
  icon: IconName;
  /** Icon tile background (gradient) and glyph colour. */
  tile: string;
  glyph: string;
  component: LazyExoticComponent<ComponentType<AppProps>>;
}

export const APPS: Record<AppId, AppMeta> = {
  terminal: {
    id: 'terminal',
    name: 'Terminal',
    description: 'Shell on your Linux machine (simulated in demo mode)',
    icon: 'terminal',
    tile: 'linear-gradient(145deg, #1d2333, #0c0f18)',
    glyph: '#7dffb0',
    component: lazy(loaders.terminal),
  },
  editor: {
    id: 'editor',
    name: 'Code',
    description: 'Code editor for project files',
    icon: 'code',
    tile: 'linear-gradient(145deg, #3a4bff, #1f2a99)',
    glyph: '#ffffff',
    component: lazy(loaders.editor),
  },
  agent: {
    id: 'agent',
    name: 'Antigravity',
    description: 'Chat and session manager for the Antigravity CLI',
    icon: 'sparkle',
    tile: 'linear-gradient(145deg, #0fb39b, #0a5c78)',
    glyph: '#fff6c9',
    component: lazy(loaders.agent),
  },
  ai: {
    id: 'ai',
    name: 'AI',
    description: 'Chat with your own open models on your GPU machine',
    icon: 'bolt',
    tile: 'linear-gradient(145deg, #8b5cf6, #2563eb 60%, #06b6d4)',
    glyph: '#ffffff',
    component: lazy(loaders.ai),
  },
  store: {
    id: 'store',
    name: 'Store',
    description: 'The AI Store: chat models, picture and video makers, with full details',
    icon: 'download',
    tile: 'linear-gradient(145deg, #f5c16c, #d9663a 55%, #6d2a5c)',
    glyph: '#ffffff',
    component: lazy(loaders.store),
  },
  make: {
    id: 'make',
    name: 'Make',
    description: 'Pictures, videos and edits from words, a sketch or your camera',
    icon: 'image',
    tile: 'linear-gradient(145deg, #ff9a62, #e0457b 55%, #5b2a86)',
    glyph: '#fff4ea',
    component: lazy(loaders.make),
  },
  computers: {
    id: 'computers',
    name: 'Computers',
    description: 'Talk to your own models, and the full Playground, VS Code, the Linux desktop and your Windows PC',
    icon: 'bolt',
    tile: 'linear-gradient(145deg, #7dff6a, #1f9d6b 55%, #0b2a3a)',
    glyph: '#06210f',
    component: lazy(loaders.computers),
  },
  draw: {
    id: 'draw',
    name: 'Draw',
    description: 'Live Draw and Flipbook: a drawing that becomes a picture under your lines, and stick-figure animation on paper notes',
    icon: 'pencil',
    tile: 'linear-gradient(145deg, #ffd23f, #ff8a3d 55%, #5a2d1c)',
    glyph: '#2a1a08',
    component: lazy(loaders.draw),
  },
  livedraw: {
    id: 'livedraw',
    name: 'Live Draw',
    description: 'Draw, and watch the drawing machine turn it into a picture underneath your lines',
    icon: 'pencil',
    tile: 'linear-gradient(145deg, #3b2a6e, #7b3fd1 55%, #ff6fae)',
    glyph: '#fff4fb',
    component: lazy(loaders.livedraw),
  },
  flipbook: {
    id: 'flipbook',
    name: 'Flipbook',
    description: 'Stick-figure animation on a pad of paper notes, drawn with the pen',
    icon: 'layers',
    tile: 'linear-gradient(145deg, #f3d36b, #e0873a 55%, #5a2d1c)',
    glyph: '#fff8e6',
    component: lazy(loaders.flipbook),
  },
  movies: {
    id: 'movies',
    name: 'Movies',
    description: 'soReal, the Lab and the Writer: a movie from one idea, clips made while the machine is on, and the words that steer them',
    icon: 'film',
    tile: 'linear-gradient(145deg, #a77bff, #c2185b 55%, #2a0a4a)',
    glyph: '#fff1e0',
    component: lazy(loaders.movies),
  },
  soreal: {
    id: 'soreal',
    name: 'soReal',
    description: 'Say what your movie is about; the AI writes it, storyboards it and makes it',
    icon: 'film',
    tile: 'linear-gradient(145deg, #ff5f6d, #c2185b 55%, #4a148c)',
    glyph: '#fff1e0',
    component: lazy(loaders.soreal),
  },
  stats: {
    id: 'stats',
    name: 'Stats',
    description: 'Every number: CPU, memory, GPU, network, disks, money and storage',
    icon: 'sliders',
    tile: 'linear-gradient(145deg, #7ee0b5, #1f8a70 55%, #12355b)',
    glyph: '#f2fff8',
    component: lazy(loaders.stats),
  },
  lab: {
    id: 'lab',
    name: 'Lab',
    description: 'Comedy, spicy, your-style movies and remixes of what you make, made while your AI machine is on, scored for how viral they could go',
    icon: 'sparkle',
    tile: 'linear-gradient(145deg, #ffd36b, #ff7a59 55%, #8a2be2)',
    glyph: '#ffffff',
    component: lazy(loaders.lab),
  },
  writer: {
    id: 'writer',
    name: 'Writer',
    description: "The Lab's prompt writer: check its work, steer it with your words, and scan every prompt it lines up",
    icon: 'pencil',
    tile: 'linear-gradient(145deg, #ffe08a, #e0a43a 50%, #6b3a1f)',
    glyph: '#fffaf0',
    component: lazy(loaders.writer),
  },
  style: {
    id: 'style',
    name: 'Style Changer',
    description: 'Your product video in a new look: pick a ready-made style, write one, or copy a photo’s look',
    icon: 'brush',
    tile: 'linear-gradient(145deg, #ff9ad5, #8b5cff 50%, #22c1e6)',
    glyph: '#ffffff',
    component: lazy(loaders.style),
  },
  gallery: {
    id: 'gallery',
    name: 'Gallery',
    description: 'Everything you have made, from every app, even with the AI machine off',
    icon: 'image',
    tile: 'linear-gradient(145deg, #7fd3ff, #3a6df0 55%, #2b1b6e)',
    glyph: '#ffffff',
    component: lazy(loaders.gallery),
  },
  simple: {
    id: 'simple',
    name: 'Simple',
    description: 'The light page: Make, Lab, Live, AI Center and Gallery, here in a window',
    icon: 'switcher',
    tile: 'linear-gradient(145deg, #8b9cff, #3b3f8f 55%, #141533)',
    glyph: '#ffffff',
    component: lazy(loaders.simple),
  },
  openstudio: {
    id: 'openstudio',
    name: 'Open Studio',
    description: 'The open-source picture and video studio, on your AI machine',
    icon: 'image',
    tile: 'linear-gradient(145deg, #2de2e6, #3a2a86 55%, #0b0820)',
    glyph: '#ffffff',
    component: lazy(loaders.openstudio),
  },
  playground: {
    id: 'playground',
    name: 'Playground',
    description: 'The full AI playground (Open WebUI) on your AI machine',
    icon: 'sliders',
    tile: 'linear-gradient(145deg, #ffb547, #f0517a)',
    glyph: '#ffffff',
    component: lazy(loaders.playground),
  },
  vscode: {
    id: 'vscode',
    name: 'VS Code',
    description: 'VS Code in the browser on your Linux machine, with an AI agent',
    icon: 'code',
    tile: 'linear-gradient(145deg, #3aa0ff, #0b4fa8)',
    glyph: '#ffffff',
    component: lazy(loaders.vscode),
  },
  desktop: {
    id: 'desktop',
    name: 'Linux desktop',
    description: 'The whole Ubuntu desktop of your Linux machine',
    icon: 'sidebar',
    tile: 'linear-gradient(145deg, #f0743e, #6b2457)',
    glyph: '#ffffff',
    component: lazy(loaders.desktop),
  },
  windows: {
    id: 'windows',
    name: 'Windows PC',
    description: 'Your Windows PC at home',
    icon: 'switcher',
    tile: 'linear-gradient(145deg, #5ad1ff, #1666d6)',
    glyph: '#ffffff',
    component: lazy(loaders.windows),
  },
  settings: {
    id: 'settings',
    name: 'Settings',
    description: 'Appearance, data and about',
    icon: 'gear',
    tile: 'linear-gradient(145deg, #8a93a8, #4b5266)',
    glyph: '#ffffff',
    component: lazy(loaders.settings),
  },
};

export function AppGlyph({ app, size = 64 }: { app: AppMeta; size?: number }) {
  return (
    <span className="glyph glyph-art" style={{ width: size, height: size }} aria-hidden>
      <AppArt id={app.id} size={size} />
    </span>
  );
}
