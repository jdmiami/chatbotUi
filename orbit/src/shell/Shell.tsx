import { useEffect } from 'react';
import { GpuChooserHost } from '../ui/GpuChooser';
import { APP_ORDER, useShell, type AppId } from '../state/shell';
import { useLayout } from '../state/viewport';
import { useVisualViewport } from '../hooks/useVisualViewport';
import { useApplySettings } from '../hooks/useApplySettings';
import { useTyping } from '../hooks/useTyping';
import { AppHost } from './AppHost';
import { AppSwitcher } from './AppSwitcher';
import { ControlCenter } from './ControlCenter';
import { Toasts } from './Toasts';
import { AiOffWarning } from './AiOffWarning';
import { IntroSheet } from './IntroSheet';
import { Home } from './o6/Home';
import { Handle } from './o5/Handle';
import { IndexMenu } from './o5/IndexMenu';
import { useChromeOnScroll } from './o5/chrome';
import { OrbCursor } from './orb/OrbCursor';
import { WriteHelp } from './orb/WriteHelp';

/**
 * Root of Orbit. Owns global layout concerns: visual viewport (keyboard), theme, overlays,
 * and hardware-keyboard shortcuts. Apps render inside <AppHost> and stay mounted while open.
 */
export function Shell() {
  useVisualViewport();
  useApplySettings();
  useTyping();
  const { activeApp, overlay, settings } = useShell();
  const layout = useLayout();
  useShortcuts();
  useOpenFromLink();

  const inApp = activeApp !== null;
  useChromeOnScroll();
  return (
    <div
      className="shell"
      data-in-app={inApp}
      data-compact={layout.compact}
      data-keyboard={layout.keyboardOpen}
      style={
        {
          // Apps leave room for the thin line at the bottom, except while the keyboard is up (it hides).
          '--app-bottom-inset': layout.keyboardOpen ? '0px' : 'calc(var(--safe-bottom) + 22px)',
        } as React.CSSProperties
      }
    >
      <Home hidden={inApp} />
      <AppHost />
      <Handle />
      {overlay === 'index' && <IndexMenu />}
      {overlay === 'switcher' && <AppSwitcher />}
      {overlay === 'control-center' && <ControlCenter />}
      {!settings.introSeen && <IntroSheet />}
      <Toasts />
      <GpuChooserHost />
      <AiOffWarning />
      <OrbCursor />
      <WriteHelp />
    </div>
  );
}

/** A link straight to an app: /orbit?open=writer opens the Writer (Simple links here). */
function useOpenFromLink() {
  useEffect(() => {
    try {
      const url = new URL(location.href);
      const app = url.searchParams.get('open') as AppId | null;
      // (?open=style still works: the Style Changer is part of Make, and launching it opens it there.)
      if (!app || !(APP_ORDER.includes(app) || app === 'style')) return;
      useShell.getState().launch(app);
      url.searchParams.delete('open');
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    } catch {
      /* no URL to read */
    }
  }, []);
}

/**
 * Hardware keyboard shortcuts (iPad Magic Keyboard etc.). Ctrl+Shift avoids clashing with
 * Safari/iPadOS (⌘) shortcuts and with shells (plain Ctrl).
 */
function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useShell.getState();
      if (e.key === 'Escape' && s.overlay) {
        // A sheet open on top (e.g. "Close app?") handles its own Escape first.
        if (document.querySelector('.sheet')) return;
        s.setOverlay(null);
        return;
      }
      if (!(e.ctrlKey && e.shiftKey) || e.metaKey || e.altKey) return;
      const apps: Record<string, AppId> = { Digit1: 'terminal', Digit2: 'editor', Digit3: 'agent', Digit4: 'ai', Digit5: 'soreal', Comma: 'settings' };
      let handled = true;
      if (apps[e.code]) s.launch(apps[e.code]);
      else if (e.code === 'KeyH') s.goHome();
      else if (e.code === 'KeyA') s.toggleOverlay('switcher');
      else if (e.code === 'Period') s.toggleOverlay('control-center');
      else if (e.code === 'Backslash') {
        if (s.split.enabled && s.activeApp && (s.activeApp === s.split.left || s.activeApp === s.split.right)) {
          s.setSplit({ enabled: false });
        } else s.openSplit();
      } else handled = false;
      if (handled) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
}

export const SHORTCUTS: { keys: string; action: string }[] = [
  { keys: 'Ctrl ⇧ 1', action: 'Open Terminal' },
  { keys: 'Ctrl ⇧ 2', action: 'Open Code' },
  { keys: 'Ctrl ⇧ 3', action: 'Open Antigravity' },
  { keys: 'Ctrl ⇧ ,', action: 'Open Settings' },
  { keys: 'Ctrl ⇧ H', action: 'Home screen' },
  { keys: 'Ctrl ⇧ A', action: 'App Switcher' },
  { keys: 'Ctrl ⇧ .', action: 'Control Center' },
  { keys: 'Ctrl ⇧ \\', action: 'Toggle Code + Chat split (iPad)' },
  { keys: 'Ctrl ⇧ Space', action: 'Ask the orb to do something' },
  { keys: 'Esc', action: 'Close an overlay or sheet' },
];
