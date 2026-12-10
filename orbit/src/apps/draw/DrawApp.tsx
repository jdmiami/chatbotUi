import type { AppProps } from '../types';
import { TabbedApp } from '../tabs/TabbedApp';
import { DRAW_TABS, useShell, type DrawTab } from '../../state/shell';

const LABELS: Record<DrawTab, string> = { livedraw: 'Live Draw', flipbook: 'Flipbook' };
const show = (t: DrawTab) => useShell.setState({ drawTab: t });

/**
 * Draw: Live Draw (a drawing becomes a picture under your lines) and Flipbook (stick-figure animation on
 * paper notes), as tabs of one app. Asking for Live Draw or Flipbook anywhere (a link, Make's "Draw it",
 * the orb) opens Draw on that tab.
 */
export default function DrawApp(props: AppProps) {
  const tab = useShell((s) => s.drawTab);
  return <TabbedApp {...props} title="Draw" tabs={DRAW_TABS} labels={LABELS} tab={tab} show={show} prefix="dr" accent="#ffd23f" />;
}
