import type { AppProps } from '../types';
import { TabbedApp } from '../tabs/TabbedApp';
import { MOVIE_TABS, useShell, type MoviesTab } from '../../state/shell';

const LABELS: Record<MoviesTab, string> = { soreal: 'soReal', lab: 'Lab', writer: 'Writer' };
const show = (t: MoviesTab) => useShell.setState({ moviesTab: t });

/**
 * Movies: soReal (a movie from one idea), the Lab (clips made while the machine is on) and the Writer
 * (the Lab's prompt writer), as tabs of one app. Asking for soReal, the Lab or the Writer anywhere (a
 * link, a button, the orb) opens Movies on that tab.
 */
export default function MoviesApp(props: AppProps) {
  const tab = useShell((s) => s.moviesTab);
  return <TabbedApp {...props} title="Movies" tabs={MOVIE_TABS} labels={LABELS} tab={tab} show={show} prefix="mv" accent="#a77bff" />;
}
