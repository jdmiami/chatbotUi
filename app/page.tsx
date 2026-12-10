import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { UI_COOKIE, uiChoice, uiHome } from '@/lib/uiChoice';
import styles from './choose.module.css';

export const dynamic = 'force-dynamic';

const CHOICES = [
  { ui: 'orbit', name: 'Orbit', what: 'Everything: every app, the orb, desktops and code.', mark: styles.markOrbit },
  { ui: 'simple', name: 'Simple', what: 'Make, Lab, AI Center and Gallery. Light and quick on a phone.', mark: styles.markSimple },
  {
    ui: 'open',
    name: 'Open Studio',
    what: 'The open-source picture and video studio. Runs on your AI machine; pick a GPU to turn it on.',
    mark: styles.markOpen,
  },
] as const;

/**
 * The front door: pick Orbit (everything), Simple (the light one) or Open Studio (the open-source
 * picture and video studio on your AI machine). The choice is remembered on this browser; each one
 * has a way back here.
 */
export default async function Home() {
  if (!(await currentUser())) redirect('/login');
  const chosen = uiChoice((await cookies()).get(UI_COOKIE)?.value);
  if (chosen) redirect(uiHome(chosen));
  return (
    <main className={styles.page}>
      <p className={styles.kick}>Welcome back</p>
      <h1 className={styles.title}>How do you want to work?</h1>
      <div className={styles.choices}>
        {CHOICES.map((c) => (
          <a key={c.ui} className={styles.choice} href={`/choose?ui=${c.ui}`}>
            <span className={`${styles.mark} ${c.mark}`} aria-hidden="true" />
            <span className={styles.words}>
              <span className={styles.name}>{c.name}</span>
              <span className={styles.what}>{c.what}</span>
            </span>
          </a>
        ))}
      </div>
      <p className={styles.note}>Remembered on this device. Switch any time from the top of each one.</p>
    </main>
  );
}
