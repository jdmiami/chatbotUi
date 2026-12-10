import type { AppProps } from '../types';
import { TabbedApp } from '../tabs/TabbedApp';
import { COMPUTER_TABS, useShell, type ComputersTab } from '../../state/shell';

const LABELS: Record<ComputersTab, string> = { ai: 'Talk', playground: 'Playground', vscode: 'VS Code', desktop: 'Linux', windows: 'Windows' };
const show = (t: ComputersTab) => useShell.setState({ computersTab: t });

/**
 * Computers: Talk (your own models on the AI machine) and the pages that open the full-screen ones (the
 * Playground, VS Code, the Linux desktop, your Windows PC), as tabs of one app. It opens on Talk. Asking
 * for Talk or one of those pages anywhere (a link, "Back to Orbit", the orb) opens Computers on that tab.
 */
export default function ComputersApp(props: AppProps) {
  const tab = useShell((s) => s.computersTab);
  return <TabbedApp {...props} title="Computers" tabs={COMPUTER_TABS} labels={LABELS} tab={tab} show={show} prefix="cp" accent="#7dff6a" />;
}
