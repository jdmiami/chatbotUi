import { Suspense, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { AppProps } from '../types';
import { APPS } from '../registry';
import type { AppId } from '../../state/shell';
import './tabs.css';

interface Props<T extends AppId> extends AppProps {
  /** The app's name, on its bar and read out for the tab list. */
  title: string;
  tabs: readonly T[];
  labels: Record<T, string>;
  /** The tab on show, and how to show another (kept in the shell, so a link or the orb can pick one). */
  tab: T;
  show: (t: T) => void;
  /** Starts each tab's and pane's id: `${prefix}-tab-lab`, `${prefix}-pane-lab`. */
  prefix: string;
  /** The underline under the tab on show: the app's room colour on the ring. */
  accent: string;
}

/**
 * An app made of other apps, as tabs (Movies, Draw). A tab is opened the first time it is shown and then
 * kept, so whatever it holds keeps its place while you look at another tab. Only the tab on show is
 * active: the others hold still and do not listen for keys.
 */
export function TabbedApp<T extends AppId>({ title, tabs, labels, tab, show, prefix, accent, isActive, placement, compact }: Props<T>) {
  const [kept, setKept] = useState<T[]>([tab]);
  useEffect(() => setKept((k) => (k.includes(tab) ? k : [...k, tab])), [tab]);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  // Arrow keys move between the tabs (and show them), Home and End go to the first and last. The key
  // stops here, so the tab on show (a flipbook turning its notes on arrows) does not act on it too.
  const onKey = (e: KeyboardEvent) => {
    const i = tabs.indexOf(tab);
    const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (to == null) return;
    e.preventDefault();
    e.stopPropagation();
    const next = tabs[(to + tabs.length) % tabs.length];
    show(next);
    buttons.current[tabs.indexOf(next)]?.focus();
  };

  return (
    <div className="tb-root" data-tab={tab} style={{ ['--tb-accent' as string]: accent }}>
      <div className="o5-ai-bar tb-bar">
        <p className="o5-ai-title">{title}</p>
        <div className="tb-tabs" role="tablist" aria-label={title} onKeyDown={onKey}>
          {tabs.map((t, i) => (
            <button
              key={t}
              ref={(el) => {
                buttons.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${prefix}-tab-${t}`}
              className="tb-tab"
              aria-selected={tab === t}
              aria-controls={`${prefix}-pane-${t}`}
              tabIndex={tab === t ? 0 : -1}
              onClick={() => show(t)}
            >
              {labels[t]}
            </button>
          ))}
        </div>
      </div>
      {tabs
        .filter((t) => kept.includes(t))
        .map((t) => {
          const Tab = APPS[t].component;
          return (
            <section key={t} className="tb-pane" id={`${prefix}-pane-${t}`} role="tabpanel" aria-labelledby={`${prefix}-tab-${t}`} hidden={tab !== t}>
              <Suspense
                fallback={
                  <div className="app-loading" role="status">
                    <span className="boot-spinner" aria-hidden /> Opening {labels[t]}…
                  </div>
                }
              >
                <Tab isActive={isActive && tab === t} placement={placement} compact={compact} />
              </Suspense>
            </section>
          );
        })}
    </div>
  );
}
