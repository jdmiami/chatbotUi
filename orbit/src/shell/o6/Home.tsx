import { useCallback, useEffect, useRef, useState } from 'react';
import { connection } from '../../services';
import { getLocalAi, type AiMachineStatus } from '../../services/ai/LocalAi';
import { useShell, type AppId } from '../../state/shell';
import { useMotionLevel } from '../../motion/MotionProvider';
import { cue } from '../../motion/feedback';
import { AppArt } from '../../ui/AppArt';
import { Icon } from '../../ui/Icon';
import { ENTRIES } from '../o5/IndexMenu';
import { RingStage, type MachineLook, type RingRoom } from './stage';
import type { ThingKey } from './engine.js';

/** One object on the ring: a room that holds one app (opens straight away) or several (a panel to pick from). */
export interface Room {
  k: ThingKey;
  name: string;
  line: string;
  col: string;
  frames?: number;
  apps: AppId[];
}

export const ROOMS: Room[] = [
  { k: 'make', name: 'Make', line: 'Pictures, videos and restyles', col: '#ff3ea5', apps: ['make', 'style'] },
  { k: 'movies', name: 'Movies', line: 'soReal and the Lab, with the Writer', col: '#a77bff', frames: 3, apps: ['soreal', 'lab', 'writer'] },
  { k: 'draw', name: 'Draw', line: 'Live Draw and Flipbook', col: '#ffd23f', apps: ['livedraw', 'flipbook'] },
  { k: 'gallery', name: 'Gallery', line: 'Everything you have made', col: '#ffb347', apps: ['gallery'] },
  { k: 'store', name: 'Store', line: 'Add and remove makers', col: '#ff3ea5', apps: ['store'] },
  {
    k: 'computers',
    name: 'Computers',
    line: 'Talk, code, desktops and Playground',
    col: '#7dff6a',
    apps: ['ai', 'agent', 'editor', 'terminal', 'vscode', 'desktop', 'windows', 'playground', 'simple'],
  },
  { k: 'settings', name: 'Settings', line: 'Settings, money and usage', col: '#2de2e6', apps: ['settings', 'stats'] },
];

const title = (id: AppId) => ENTRIES.find((e) => e.id === id)?.title ?? id;
const line = (id: AppId) => ENTRIES.find((e) => e.id === id)?.line ?? '';
const greeting = (h: number) => (h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening');

const LOOK: Record<AiMachineStatus['state'], MachineLook> = { unconfigured: 'off', off: 'off', error: 'off', starting: 'starting', downloading: 'starting', on: 'on' };
const SAY: Record<AiMachineStatus['state'], string> = {
  unconfigured: 'Not set up yet',
  off: 'Off',
  error: 'In trouble',
  starting: 'Waking up',
  downloading: 'Getting its models',
  on: 'On',
};
const price = (s: AiMachineStatus | null) => (s?.state === 'on' && s.costPerHour ? ` · $${s.costPerHour.toFixed(2)}/h` : '');

/**
 * Orbit 0.6's home: seven sprite-stacked objects on a ring in a dark void, the AI machine in the
 * middle. Swipe to turn, tap to open. Rooms with several apps open a stacked-pixel panel.
 */
export function Home({ hidden }: { hidden: boolean }) {
  const { launch, openApps } = useShell();
  const level = useMotionLevel();
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const top = useRef<HTMLElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const stage = useRef<RingStage | null>(null);
  const still = useRef(level === 'off');
  still.current = level === 'off';
  const [front, setFront] = useState(0);
  const [room, setRoom] = useState<Room | null>(null);
  const [machineOpen, setMachineOpen] = useState(false);
  const [ai, setAi] = useState<AiMachineStatus | null>(null);
  const [machineError, setMachineError] = useState('');

  // Turning on asks which GPU first, with its price (cancelling leaves it off). The panel closes for
  // that chooser; if starting fails it opens again with the reason.
  const startMachine = useCallback(() => {
    setMachineOpen(false);
    setMachineError('');
    getLocalAi()
      .power('start')
      .then((st) => {
        setAi(st);
        cue('send');
      })
      .catch((e: unknown) => {
        setMachineError((e as Error)?.message || 'That did not work. Try again.');
        setMachineOpen(true);
        cue('error');
      });
  }, []);

  const open = useCallback(
    (r: Room) => {
      cue('pop');
      if (r.apps.length === 1) launch(r.apps[0]);
      else setRoom(r);
    },
    [launch],
  );
  const openRef = useRef(open);
  openRef.current = open;

  // The scene: built once, drawn only while home is on screen.
  useEffect(() => {
    if (!host.current || !canvas.current) return;
    const s = new RingStage(host.current, canvas.current, {
      rooms: ROOMS.map<RingRoom>((r) => ({ k: r.k, col: r.col, frames: r.frames })),
      insets: () => {
        const h = host.current?.getBoundingClientRect();
        const t = top.current?.getBoundingClientRect();
        const f = foot.current?.getBoundingClientRect();
        return { top: t && h ? t.bottom - h.top + 8 : 80, bottom: f && h ? h.bottom - f.top + 6 : 170 };
      },
      still: () => still.current,
      onFront: (i) => {
        setFront(i);
        cue('tap');
      },
      onOpen: (i) => openRef.current(ROOMS[i]),
      onMachine: () => {
        cue('tap');
        setMachineOpen(true);
      },
    });
    stage.current = s;
    return () => {
      s.destroy();
      stage.current = null;
    };
  }, []);

  useEffect(() => {
    const s = stage.current;
    if (!s) return;
    if (hidden) s.stop();
    else s.start();
  }, [hidden]);

  // The AI machine's state: now, then every 15 s while home shows (every 4 s while it wakes up).
  const refresh = useCallback(() => {
    getLocalAi()
      .status()
      .then((st) => setAi(st))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (hidden) return;
    refresh();
    const waking = ai?.state === 'starting' || ai?.state === 'downloading';
    const id = window.setInterval(refresh, waking ? 4000 : 15000);
    return () => window.clearInterval(id);
  }, [hidden, refresh, ai?.state]);
  useEffect(() => {
    stage.current?.setMachine(ai ? LOOK[ai.state] : 'off');
  }, [ai]);

  // Arrow keys turn the ring (not while typing or with a panel open); the Open button takes Enter.
  useEffect(() => {
    if (hidden || room || machineOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest('input, textarea, [contenteditable="true"], [role="dialog"]')) return;
      if (useShell.getState().overlay) return;
      if (e.key === 'ArrowLeft') stage.current?.turn(-1);
      else if (e.key === 'ArrowRight') stage.current?.turn(1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hidden, room, machineOpen]);

  const r = ROOMS[front];
  const last = openApps[0];
  const demo = connection.mode !== 'host';

  return (
    <main className="o6-home" data-hidden={hidden} aria-hidden={hidden} inert={hidden || undefined} aria-label="Home">
      <div className="o6-stage" ref={host}>
        <canvas ref={canvas} aria-hidden />
      </div>

      <header className="o6-top" ref={top}>
        <div className="o6-title">
          <h1>Orbit 0.6</h1>
          <p>{`${greeting(new Date().getHours())}. ${demo ? 'You are in the demo workspace.' : 'Your Linux machine is connected.'}`}</p>
        </div>
        <button type="button" className="o6-chip" data-state={ai ? LOOK[ai.state] : 'off'} onClick={() => setMachineOpen(true)}>
          <span className="o6-dot" aria-hidden />
          AI machine · {ai ? SAY[ai.state] : '…'}
          {price(ai)}
        </button>
      </header>

      {last && (
        <button type="button" className="o6-back" onClick={() => launch(last)}>
          <Icon name="back" size={16} /> Back to {title(last)}
        </button>
      )}

      <div className="o6-foot" ref={foot}>
        <h2 className="o6-name" aria-live="polite">
          {r.name}
        </h2>
        <p className="o6-line">{r.line}</p>
        <div className="o6-ctrl">
          <button type="button" className="o6-btn" aria-label="Turn left" onClick={() => stage.current?.turn(-1)}>
            <Icon name="back" size={20} />
          </button>
          <button type="button" className="o6-btn o6-open" aria-label={`Open ${r.name}`} onClick={() => open(r)}>
            Open
          </button>
          <button type="button" className="o6-btn" aria-label="Turn right" onClick={() => stage.current?.turn(1)}>
            <Icon name="forward" size={20} />
          </button>
        </div>
      </div>

      <nav className="visually-hidden" aria-label="Rooms">
        <ul>
          {ROOMS.map((x, i) => (
            <li key={x.k}>
              <button
                type="button"
                onClick={() => {
                  stage.current?.goTo(i);
                  open(x);
                }}
              >
                {x.name}: {x.line}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {room && (
        <RoomPanel
          room={room}
          onClose={() => setRoom(null)}
          onPick={(id) => {
            setRoom(null);
            launch(id);
          }}
        />
      )}
      {machineOpen && (
        <MachinePanel
          ai={ai}
          startError={machineError}
          onStart={startMachine}
          onClose={() => {
            setMachineOpen(false);
            setMachineError('');
          }}
          onChange={setAi}
        />
      )}
    </main>
  );
}

/** A stacked-pixel panel: the slab plus darker copies stepped behind it. */
function Slab({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  // Focus goes in once (status refreshes must not pull it back), stays inside, and returns afterwards.
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = panel.current;
    el?.querySelector<HTMLElement>('button')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab' || !el) return;
      const all = Array.from(el.querySelectorAll<HTMLElement>('button, [href]')).filter((n) => !n.hasAttribute('disabled'));
      if (!all.length) return;
      const first = all[0];
      const last = all[all.length - 1];
      if (!el.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      if (!document.activeElement || document.activeElement === document.body || !document.activeElement.isConnected) prev?.focus?.();
    };
  }, []);
  return (
    <div className="o6-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="o6-slab" role="dialog" aria-modal="true" aria-label={label} ref={panel}>
        <div className="o6-slab-head">
          <h2>{label}</h2>
          <button type="button" className="o6-x" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function RoomPanel({ room, onClose, onPick }: { room: Room; onClose: () => void; onPick: (id: AppId) => void }) {
  return (
    <Slab label={room.name} onClose={onClose}>
      <p className="o6-slab-line">{room.line}</p>
      <ul className="o6-apps">
        {room.apps.map((id) => (
          <li key={id}>
            <button type="button" className="o6-app" onClick={() => onPick(id)}>
              <AppArt id={id} size={44} />
              <span className="o6-app-name">{title(id)}</span>
              <span className="o6-app-line">{line(id)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Slab>
  );
}

function MachinePanel({
  ai,
  startError,
  onStart,
  onClose,
  onChange,
}: {
  ai: AiMachineStatus | null;
  startError: string;
  onStart: () => void;
  onClose: () => void;
  onChange: (s: AiMachineStatus) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const [stopError, setError] = useState('');
  const error = stopError || startError;
  const state = ai?.state ?? 'off';
  const isOn = state === 'on' || state === 'starting' || state === 'downloading';

  const turnOff = async () => {
    setBusy(true);
    setError('');
    try {
      const s = await getLocalAi().power('stop');
      onChange(s);
      cue('done');
      onClose();
    } catch (e) {
      setError((e as Error).message || 'That did not work. Try again.');
      cue('error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Slab label="AI machine" onClose={onClose}>
      <p className="o6-slab-line">
        {ai ? SAY[ai.state] : 'Checking…'}
        {price(ai)}
        {ai?.detail ? ` · ${ai.detail}` : ''}
      </p>
      <p className="o6-note">
        The big box is your AI machine: it makes pictures, videos and movies, and runs your chat models. It costs money only while it is on.
        The small box beside it is the Writer's machine.
      </p>
      {error && (
        <p className="o6-error" role="alert">
          {error}
        </p>
      )}
      <div className="o6-slab-actions">
        {!isOn && state !== 'unconfigured' && (
          <button type="button" className="o6-btn o6-open" disabled={busy} onClick={onStart}>
            Turn on…
          </button>
        )}
        {isOn && !confirmOff && (
          <button type="button" className="o6-btn" disabled={busy} onClick={() => setConfirmOff(true)}>
            Turn off
          </button>
        )}
        {isOn && confirmOff && (
          <button type="button" className="o6-btn o6-danger" disabled={busy} onClick={turnOff}>
            Yes, turn it off
          </button>
        )}
      </div>
      {isOn && confirmOff && <p className="o6-note">Anything it is making now will stop.</p>}
      {state === 'unconfigured' && <p className="o6-note">It is not set up yet. Settings has the steps.</p>}
    </Slab>
  );
}
