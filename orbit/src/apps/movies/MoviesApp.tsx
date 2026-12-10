import { Suspense, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { AppProps } from '../types';
import { APPS } from '../registry';
import { MOVIE_TABS, useShell, type MoviesTab } from '../../state/shell';
import './movies.css';

const LABELS: Record<MoviesTab, string> = { soreal: 'soReal', lab: 'Lab', writer: 'Writer' };

/**
 * Movies: soReal (a movie from one idea), the Lab (clips made while the machine is on) and the Writer
 * (the Lab's prompt writer), as tabs of one app. A tab is opened the first time it is shown and then
 * kept, so a movie being set up or a Lab run keeps its place while you look at another tab. Asking for
 * soReal, the Lab or the Writer anywhere (a link, a button, the orb) opens Movies on that tab.
 */
export default function MoviesApp({ isActive, placement, compact }: AppProps) {
  const tab = useShell((s) => s.moviesTab);
  const show = (t: MoviesTab) => useShell.setState({ moviesTab: t });
  const [kept, setKept] = useState<MoviesTab[]>([tab]);
  useEffect(() => setKept((k) => (k.includes(tab) ? k : [...k, tab])), [tab]);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  // Arrow keys move between the tabs (and show them), Home and End go to the first and last.
  const onKey = (e: KeyboardEvent) => {
    const i = MOVIE_TABS.indexOf(tab);
    const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? MOVIE_TABS.length - 1 : null;
    if (to == null) return;
    e.preventDefault();
    const next = MOVIE_TABS[(to + MOVIE_TABS.length) % MOVIE_TABS.length];
    show(next);
    tabs.current[MOVIE_TABS.indexOf(next)]?.focus();
  };

  return (
    <div className="mv-root" data-tab={tab}>
      <div className="o5-ai-bar mv-bar">
        <p className="o5-ai-title">Movies</p>
        <div className="mv-tabs" role="tablist" aria-label="Movies" onKeyDown={onKey}>
          {MOVIE_TABS.map((t, i) => (
            <button
              key={t}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`mv-tab-${t}`}
              className="mv-tab"
              aria-selected={tab === t}
              aria-controls={`mv-pane-${t}`}
              tabIndex={tab === t ? 0 : -1}
              onClick={() => show(t)}
            >
              {LABELS[t]}
            </button>
          ))}
        </div>
      </div>
      {MOVIE_TABS.filter((t) => kept.includes(t)).map((t) => {
        const Tab = APPS[t].component;
        return (
          <section key={t} className="mv-pane" id={`mv-pane-${t}`} role="tabpanel" aria-labelledby={`mv-tab-${t}`} hidden={tab !== t}>
            <Suspense
              fallback={
                <div className="app-loading" role="status">
                  <span className="boot-spinner" aria-hidden /> Opening {LABELS[t]}…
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
