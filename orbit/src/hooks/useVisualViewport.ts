import { useEffect } from 'react';
import { useViewportStore } from '../state/viewport';

/**
 * Tracks the *visual* viewport, which on iOS Safari shrinks when the on-screen keyboard opens
 * (the layout viewport does not). We publish:
 *   --app-height      visible height in px (the shell is sized to this)
 *   --vv-offset-top   how far iOS has scrolled the visual viewport (keeps the shell pinned)
 *   --keyboard-inset  approximate keyboard height
 * and a `keyboardOpen` flag in the viewport store (the dock hides while typing).
 */
export function useVisualViewport() {
  const setViewport = useViewportStore((s) => s.set);

  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;
    let frame = 0;

    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const layoutHeight = window.innerHeight;
        const editing = isEditableFocused();
        const visible = vv?.height ?? layoutHeight;
        const keyboard = Math.max(0, layoutHeight - visible - (vv?.offsetTop ?? 0));
        // A soft keyboard is at least ~150px; smaller differences are browser chrome changing. And it is
        // only ever up while something takes typing: the app on the iPhone Home Screen sometimes keeps
        // reporting the keyboard's smaller height after it has gone, which left the page shorter and
        // shorter at the bottom. With nothing to type in, the page is always the whole screen.
        const keyboardOpen = editing && (keyboard > 150 || (isCoarsePointer() && visible < layoutHeight * 0.75));
        const offsetTop = keyboardOpen ? (vv?.offsetTop ?? 0) : 0;
        // Safari 26 on iPhone floats its AutoFill and hide-keyboard buttons over the bottom of the
        // page, just above the keyboard: keep what you type (and the composer's buttons) above them.
        const covered = keyboardOpen && floatingKeyboardBar ? FLOATING_BAR : 0;
        const height = keyboardOpen ? visible - covered : layoutHeight;
        // iOS can leave the page itself scrolled up after the keyboard goes: put it back.
        if (!keyboardOpen && (window.scrollY || document.documentElement.scrollTop)) window.scrollTo(0, 0);
        root.style.setProperty('--app-height', `${Math.round(height)}px`);
        root.style.setProperty('--vv-offset-top', `${Math.round(offsetTop)}px`);
        root.style.setProperty('--keyboard-inset', `${keyboardOpen ? Math.round(keyboard + covered) : 0}px`);
        setViewport({
          width: Math.round(window.innerWidth),
          height: Math.round(height),
          keyboardOpen,
        });
        // What you type always comes first: once the keyboard is up (and the layout has shrunk to
        // the space above it), bring the box being typed in back into view wherever it is.
        if (keyboardOpen && editing) keepInView(document.activeElement as HTMLElement);
      });
    };

    // iOS may scroll even overflow:hidden boxes to reveal a focused input under the keyboard,
    // which leaves part of the app shifted out of view. Those boxes never scroll on purpose,
    // so put them straight back.
    const unshift = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLElement) || el.scrollTop === 0) return;
      if (getComputedStyle(el).overflowY === 'hidden') el.scrollTop = 0;
    };
    document.addEventListener('scroll', unshift, true);

    update();
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', update);
    // The keyboard takes a moment to slide away, and the Home Screen app doesn't always say when it
    // has: look again once it surely has.
    let later: number[] = [];
    const settle = () => {
      later.forEach(clearTimeout);
      later = [300, 800].map((ms) => window.setTimeout(update, ms));
    };
    document.addEventListener('focusout', settle);
    document.addEventListener('visibilitychange', update);
    return () => {
      cancelAnimationFrame(frame);
      later.forEach(clearTimeout);
      document.removeEventListener('focusout', settle);
      document.removeEventListener('visibilitychange', update);
      document.removeEventListener('scroll', unshift, true);
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      document.removeEventListener('focusin', update);
      document.removeEventListener('focusout', update);
    };
  }, [setViewport]);
}

/** Height of iOS 26's floating bar above the iPhone keyboard (AutoFill, hide keyboard), with its margin. */
const FLOATING_BAR = 76;
const floatingKeyboardBar = typeof navigator !== 'undefined' && hasFloatingKeyboardBar(navigator.userAgent);

/**
 * iOS 26 and later float their AutoFill and hide-keyboard buttons over the page just above the iPhone
 * keyboard, outside the visual viewport. Read from the iOS version ("iPhone OS 26_1"), not Safari's
 * ("Version/26"): Orbit added to the Home Screen runs without Safari's version in its user agent,
 * and the bar is there all the same.
 */
export function hasFloatingKeyboardBar(userAgent: string): boolean {
  if (!/iPhone/.test(userAgent)) return false;
  const ios = Number(userAgent.match(/iPhone OS (\d+)_/)?.[1] ?? 0);
  const safari = Number(userAgent.match(/Version\/(\d+)/)?.[1] ?? 0);
  return Math.max(ios, safari) >= 26;
}

let keepTimer = 0;
/** Scroll the box being typed in into view, after the keyboard has finished arriving (it animates in). */
function keepInView(el: HTMLElement) {
  clearTimeout(keepTimer);
  keepTimer = window.setTimeout(() => {
    if (document.activeElement !== el) return;
    const r = el.getBoundingClientRect();
    const seen = window.visualViewport?.height ?? window.innerHeight;
    if (r.top >= 0 && r.bottom <= seen) return;
    el.scrollIntoView({ block: r.height > seen * 0.6 ? 'start' : 'center', behavior: 'smooth' });
  }, 320);
}

function isEditableFocused() {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  // A frame (a desktop, VS Code) may be typing inside itself: count it, so the keyboard is never ignored there.
  return el.isContentEditable || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'IFRAME';
}

function isCoarsePointer() {
  return window.matchMedia?.('(pointer: coarse)').matches ?? false;
}
