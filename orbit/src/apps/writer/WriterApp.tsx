import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { AppProps } from '../types';
import { ConfirmSheet, IconButton, Segmented, Toggle } from '../../ui/components';
import { MagChapter, MagContents, MagCover } from '../../ui/Magazine';
import { Icon } from '../../ui/Icon';
import { TextArea, TextField } from '../../ui/TextArea';
import { Censor } from '../../ui/Censor';
import { isNsfw } from '../../ui/nsfw';
import { MachineNotice } from '../../ui/MachineNotice';
import { SpeedChoice, useSpeed } from '../../ui/SpeedChoice';
import { useShell } from '../../state/shell';
import { useScrollDepth } from '../../shell/o5/depth';
import { AiError, getLocalAi, type AiMachineStatus, type LabIdea, type MemeLabState, type WriterInfo, type WriterRound, type WriterTry } from '../../services/ai/LocalAi';
import { ago, highlight, hitsOf, splitWords, topPhrases, topWords } from './words';
import '../store/store.css';
import '../ai/ai.css';
import './writer.css';

/**
 * The Writer: the Lab's prompt writer, on its own page. Is it working (your own uncensored writer on
 * its own GPU, or the site's), what it wrote and how fast; your words, which every round builds its
 * scenes around (and words it must never use); every prompt waiting in the Lab's line, with your words
 * highlighted, to edit, rewrite around other words, move up or drop; and your own Make prompts and the
 * words you use most, to pick new words from.
 */
export default function WriterApp({ isActive }: AppProps) {
  const ai = useMemo(() => getLocalAi(), []);
  const toast = useShell((s) => s.toast);
  const launch = useShell((s) => s.launch);
  const scroller = useRef<HTMLDivElement>(null);
  useScrollDepth(scroller, isActive, 'edges');

  const [status, setStatus] = useState<AiMachineStatus | null>(null);
  const [powering, setPowering] = useState(false);
  const speed = useSpeed(status);
  const [info, setInfo] = useState<WriterInfo | null>(null);
  const [lab, setLab] = useState<MemeLabState | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [only, setOnly] = useState<string[]>([]);

  const refreshStatus = useCallback(async () => {
    try {
      setStatus(await ai.status());
    } catch {
      /* the site isn't behind Orbit (preview, tests) */
    }
  }, [ai]);
  useEffect(() => {
    if (!isActive) return;
    void refreshStatus();
    const waking = status && status.state !== 'on' && status.state !== 'off' && status.state !== 'unconfigured';
    const t = setInterval(refreshStatus, waking ? 5000 : 30000);
    return () => clearInterval(t);
  }, [isActive, refreshStatus, status?.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const wasOn = useRef(false);
  if (status?.state === 'on') wasOn.current = true;
  else if (status && status.state !== 'error') wasOn.current = false;
  const machineOn = status?.state === 'on' || wasOn.current;

  const load = useCallback(() => {
    Promise.all([ai.writerInfo(), ai.memeLab()]).then(
      ([w, l]) => {
        setInfo(w);
        setLab(l);
        setMissing(false);
      },
      (err: Error) => {
        if (err instanceof AiError && err.status === 404) setMissing(true);
        else setError(err.message);
      },
    );
  }, [ai]);
  useEffect(() => {
    if (!machineOn || !isActive) return;
    load();
    const t = window.setInterval(load, 8000);
    return () => window.clearInterval(t);
  }, [machineOn, isActive, load]);

  const turnOn = async () => {
    setPowering(true);
    try {
      setStatus(await ai.power('start', speed.chosen?.id));
      toast('Turning the AI machine on. The Writer opens as soon as it is ready (2–4 minutes); the writer gets its own GPU when the Lab needs prompts.', 'info');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setPowering(false);
    }
  };

  /** Run one action: what it gives back replaces the Lab or the Writer. */
  const act = <T extends MemeLabState | WriterInfo>(what: string, p: Promise<T>, after?: (r: T) => void) => {
    setBusy(what);
    return p
      .then(
        (r) => {
          if ('queue' in r) setLab(r as MemeLabState);
          else setInfo(r as WriterInfo);
          setError(null);
          after?.(r);
        },
        (err: Error) => setError(err.message),
      )
      .finally(() => setBusy(null));
  };

  const keywords = info?.keywords ?? lab?.keywords ?? [];
  const never = info?.never ?? lab?.never ?? [];
  const saveWords = (next: { keywords?: string[]; never?: string[]; steer?: boolean }) => {
    // Shown at once; the machine's answer follows.
    setInfo((i) => (i ? { ...i, ...next } : i));
    void act('words', ai.setWriterWords(next));
  };
  const addKeyword = (w: string) => !keywords.some((k) => k.toLowerCase() === w.toLowerCase()) && saveWords({ keywords: [...keywords, w] });
  const addNever = (w: string) => !never.some((k) => k.toLowerCase() === w.toLowerCase()) && saveWords({ never: [...never, w] });

  // The lens: what you type, and the words you picked, narrow every list below.
  const matches = useCallback(
    (text: string) => {
      const t = text.toLowerCase();
      if (query.trim() && !query.toLowerCase().split(/\s+/).filter(Boolean).every((q) => t.includes(q))) return false;
      if (only.length && hitsOf(text, only).length < only.length) return false;
      return true;
    },
    [query, only],
  );

  const chapters = [
    { id: 'wr-check', title: 'Is it working' },
    { id: 'wr-words', title: 'Your words' },
    { id: 'wr-line', title: 'Up next' },
    { id: 'wr-yours', title: 'Your prompts' },
    { id: 'wr-history', title: 'Every round' },
  ];

  return (
    <div className="st-app wr-app" data-testid="writer">
      <div className="st-scroll mag" ref={scroller}>
        <MagCover kicker={<>The Lab’s prompt writer{info ? ` · ${writerWord(info)}` : ''}</>} title="Writer" dek="Check how it writes, steer it with your words, and scan every prompt it lines up for the Lab.">
          <div className="wr-cover-actions">
            <button type="button" className="btn ghost" onClick={() => launch('lab')}>
              <Icon name="sparkle" size={16} /> Open the Lab
            </button>
          </div>
          {status && !machineOn && status.state !== 'off' && <p className="ai-muted">Your AI machine is waking up. The Writer opens as soon as it is ready.</p>}
          {status && !machineOn && status.state === 'off' && (
            <MachineNotice id="writer" label="AI machine off">
              <div className="ai-banner" role="status">
                <p>
                  <strong>Two machines work here.</strong> Your AI machine runs the Lab and this page: turn it on first. The writer then gets its <strong>own separate GPU</strong> on GPU.ai, the cheapest one it fits on (cents an hour). It turns
                  on by itself when the Lab needs prompts and off again once the line is full. It never shares your AI machine’s GPU.
                </p>
                <p data-testid="wr-gpu-which">
                  The GPU you pick next is <strong>for your makers</strong> (the AI machine). You never pick the writer’s GPU: it chooses its own.
                </p>
                <SpeedChoice {...speed} />
                <button type="button" className="btn primary" onClick={() => void turnOn()} disabled={powering}>
                  {powering ? 'Turning on…' : 'Turn on the AI machine'}
                </button>
              </div>
            </MachineNotice>
          )}
          {!status && <p className="ai-muted">The Writer works while your AI machine is on.</p>}
          {missing && <p className="ai-muted">Your AI machine is on an older version. The Writer arrives the next time it starts.</p>}
          {error && (
            <p className="ai-error" role="alert">
              {error}
            </p>
          )}
          <MagContents chapters={chapters} />
        </MagCover>

        {machineOn && info && lab && (
          <>
            <Lens query={query} setQuery={setQuery} keywords={keywords} only={only} setOnly={setOnly} />
            <CheckChapter ai={ai} info={info} lab={lab} keywords={keywords} busy={busy} act={act} />
            <WordsChapter info={info} keywords={keywords} never={never} saveWords={saveWords} addKeyword={addKeyword} addNever={addNever} />
            <LineChapter ai={ai} lab={lab} keywords={keywords} busy={busy} act={act} matches={matches} max={info.queueMax} />
            <YoursChapter ai={ai} info={info} keywords={keywords} busy={busy} act={act} matches={matches} />
            <HistoryChapter rounds={info.rounds} />
          </>
        )}
        {machineOn && !info && !missing && !error && <p className="ai-muted">Opening the Writer…</p>}
      </div>
    </div>
  );
}

type Act = <T extends MemeLabState | WriterInfo>(what: string, p: Promise<T>, after?: (r: T) => void) => Promise<void>;

/** One word for where the writer is. */
function writerWord(info: WriterInfo): string {
  const w = info.writer;
  if (w?.state === 'ready') return 'your writer is on';
  if (w?.state === 'starting') return 'your writer is starting';
  if (w) return 'your writer is resting';
  return info.siteWriter ? "the site's writer" : 'no writer';
}

/** A prompt with your words highlighted, each in its own colour. */
export function Hi({ text, keywords }: { text: string; keywords: string[] }) {
  return (
    <>
      {highlight(text, keywords).map((p, i) =>
        p.k === undefined || p.k < 0 ? (
          <span key={i}>{p.text}</span>
        ) : (
          <mark key={i} className="wr-mark" data-k={p.k % 6}>
            {p.text}
          </mark>
        ),
      )}
    </>
  );
}

/** Search and your words, always at hand while scanning. */
function Lens({ query, setQuery, keywords, only, setOnly }: { query: string; setQuery: (q: string) => void; keywords: string[]; only: string[]; setOnly: (o: string[]) => void }) {
  return (
    <div className="wr-lens" role="search">
      <label className="wr-search">
        <Icon name="search" size={16} />
        <TextField value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search every prompt" aria-label="Search every prompt" autoComplete="off" enterKeyHint="search" />
      </label>
      {keywords.length > 0 && (
        <div className="wr-lens-words" role="group" aria-label="Show only prompts with these words">
          {keywords.map((k, i) => {
            const on = only.some((o) => o.toLowerCase() === k.toLowerCase());
            return (
              <button key={k} type="button" className="wr-word" data-k={i % 6} aria-pressed={on} onClick={() => setOnly(on ? only.filter((o) => o.toLowerCase() !== k.toLowerCase()) : [...only, k])}>
                {k}
              </button>
            );
          })}
          {only.length > 0 && (
            <button type="button" className="btn small ghost" onClick={() => setOnly([])}>
              Show all
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function CheckChapter({ ai, info, lab, keywords, busy, act }: { ai: ReturnType<typeof getLocalAi>; info: WriterInfo; lab: MemeLabState; keywords: string[]; busy: string | null; act: Act }) {
  const [count, setCount] = useState('3');
  const [kind, setKind] = useState<'clip' | 'picture'>(lab.mix === 'pictures' ? 'picture' : 'clip');
  const [note, setNote] = useState('');
  const [tried, setTried] = useState<WriterTry | null>(null);
  const [trying, setTrying] = useState(false);
  const [tryError, setTryError] = useState<string | null>(null);
  const w = info.writer;
  const last = info.rounds.find((r) => !r.error) ?? null;
  const lastFail = info.rounds[0]?.error ? info.rounds[0] : null;

  const tryIt = async (e?: FormEvent) => {
    e?.preventDefault();
    setTrying(true);
    setTryError(null);
    try {
      setTried(await ai.tryWriter({ kind, count: Number(count), note: note.trim() || undefined }));
    } catch (err) {
      setTryError((err as Error).message);
    } finally {
      setTrying(false);
    }
  };

  return (
    <MagChapter n={1} id="wr-check" title="Is it working" dek="Your own uncensored writer runs on its own small GPU and turns itself off once the line is full.">
      <ul className="wr-machines" aria-label="The two machines">
        <li>
          <span className="wr-machine-dot" data-on="true" aria-hidden />
          <span className="wr-machine-name">AI machine</span>
          <span className="wr-machine-what">On · runs the Lab, the line and this page</span>
        </li>
        <li data-testid="writer-machine">
          <span className="wr-machine-dot" data-on={w?.state === 'ready' ? 'true' : w?.state === 'starting' ? 'starting' : 'false'} aria-hidden />
          <span className="wr-machine-name">Writer’s own GPU</span>
          <span className="wr-machine-what">{machineLine(info)}</span>
        </li>
      </ul>
      <div className="wr-status" data-state={w?.state ?? (info.siteWriter ? 'site' : 'none')} role="status" data-testid="writer-status">
        <span className="wr-status-dot" aria-hidden />
        <div className="wr-status-text">
          <p className="wr-status-word">{statusWord(info)}</p>
          <p className="wr-status-line">{statusLine(info)}</p>
          {w?.error && w.state !== 'ready' && <p className="ai-muted">Last try to turn it on: {w.error}</p>}
        </div>
        {w && w.state === 'off' && (
          <button type="button" className="btn primary" onClick={() => void act('wake', ai.wakeWriter())} disabled={busy === 'wake'}>
            <Icon name="bolt" size={16} /> {busy === 'wake' ? 'Asking…' : 'Turn the writer on now'}
          </button>
        )}
      </div>

      <dl className="wr-figures">
        <div>
          <dt>Waiting in line</dt>
          <dd>
            {lab.queue.length}
            <small> / {info.queueMax}</small>
          </dd>
        </div>
        <div>
          <dt>Last round</dt>
          <dd>{last ? `${last.count} in ${secs(last.ms)}` : '—'}</dd>
        </div>
        <div>
          <dt>Learns from</dt>
          <dd>
            {Math.min(info.yours.length, info.learnsFrom?.own ?? 40)}
            <small> of your prompts</small>
          </dd>
        </div>
        <div>
          <dt>Your words in line</dt>
          <dd>{keywords.length ? `${lab.queue.filter((q) => hitsOf(q.prompt, keywords).length).length} / ${lab.queue.length}` : '—'}</dd>
        </div>
      </dl>
      {last && (
        <p className="ai-muted" data-testid="writer-last">
          Last round {ago(last.at)}: {last.count} {last.kind === 'clip' ? 'video' : 'picture'} prompt{last.count === 1 ? '' : 's'} by {last.by === 'own' ? 'your own writer' : "the site's writer"}
          {last.keywords?.length ? `, ${last.hits ?? 0} with your words` : ''}.
        </p>
      )}
      {lastFail && <p className="ai-muted">Latest try failed: {lastFail.error}</p>}

      <form className="wr-try" onSubmit={(e) => void tryIt(e)} aria-labelledby="wr-try-t">
        <p className="o5-kicker" id="wr-try-t">
          Test it
        </p>
        <p className="ai-muted">It writes a few right now, the way it writes for the Lab{keywords.length ? ', around your words' : ''}. Nothing goes in the line unless you add it.</p>
        <div className="wr-row">
          <Segmented<'clip' | 'picture'>
            label="Write prompts for"
            value={kind}
            options={[
              { value: 'clip', label: 'Videos' },
              { value: 'picture', label: 'Pictures' },
            ]}
            onChange={setKind}
          />
          <Segmented
            label="How many"
            value={count}
            options={[
              { value: '3', label: '3' },
              { value: '5', label: '5' },
              { value: '10', label: '10' },
            ]}
            onChange={setCount}
          />
        </div>
        <TextField className="wr-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything else for this test (optional)" aria-label="Anything else for this test" autoComplete="off" />
        <button type="submit" className="btn primary" disabled={trying}>
          <Icon name="sparkle" size={16} /> {trying ? 'Writing…' : 'Test the writer'}
        </button>
        {tryError && <p className="ai-error">{tryError}</p>}
        <div aria-live="polite">
          {tried && (
            <div className="wr-tried" data-testid="writer-tried">
              <p className="ai-muted">
                {tried.prompts.length} written in {secs(tried.ms)} by {tried.by === 'own' ? 'your own writer' : "the site's writer"}.
              </p>
              <ol className="wr-list">
                {tried.prompts.map((p) => (
                  <li key={p} className="wr-card">
                    <Censor as="div" text nsfw={isNsfw(p)}>
                      <p className="wr-text">
                        <Hi text={p} keywords={keywords} />
                      </p>
                    </Censor>
                    <div className="wr-actions">
                      <button type="button" className="btn small" onClick={() => void act('add', ai.addLabPrompts({ prompts: [p], kind: tried.kind, by: tried.by }), () => setTried((t) => (t ? { ...t, prompts: t.prompts.filter((x) => x !== p) } : t)))}>
                        <Icon name="plus" size={14} /> Add to the line
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
              {tried.prompts.length > 1 && (
                <button type="button" className="btn" onClick={() => void act('add', ai.addLabPrompts({ prompts: tried.prompts, kind: tried.kind, by: tried.by }), () => setTried(null))}>
                  Add all {tried.prompts.length} to the line
                </button>
              )}
            </div>
          )}
        </div>
      </form>
    </MagChapter>
  );
}

function statusWord(info: WriterInfo): string {
  const w = info.writer;
  if (w?.state === 'ready') return 'On and writing';
  if (w?.state === 'starting') return 'Starting';
  if (w) return 'Resting';
  return info.siteWriter ? "The site's writer" : 'No writer';
}

function statusLine(info: WriterInfo): string {
  const w = info.writer;
  const gpu = w?.gpu || w?.pricePerHour ? ` (${[w.gpu, w.pricePerHour ? `$${w.pricePerHour.toFixed(2)}/h` : null].filter(Boolean).join(', ')})` : '';
  if (w?.state === 'ready') return `Your own uncensored writer is on its own GPU${gpu} and writes the whole line ahead in your style, then turns itself off.`;
  if (w?.state === 'starting')
    return `Turning on on its own GPU${gpu} (usually a few minutes${w.askedAt ? `, asked ${ago(w.askedAt)}` : ''}). Meanwhile the site's writer keeps the line going.`;
  if (w) return `It turns on by itself when fewer than ${info.refill} prompts are waiting, and off again once the line is full.`;
  return info.siteWriter ? "Your own writer isn't set up on this machine: the site's writer writes the Lab's prompts." : 'No writer can be reached from your machine right now.';
}

/** The writer's own machine in one line: where it runs and what it costs. */
function machineLine(info: WriterInfo): string {
  const w = info.writer;
  if (!w) return info.siteWriter ? "Not set up: the site's writer fills in" : 'Not set up';
  const where = [w.gpu, w.pricePerHour ? `$${w.pricePerHour.toFixed(2)}/h` : null].filter(Boolean).join(' · ');
  if (w.state === 'ready') return `On${where ? ` · ${where}` : ''} · separate from your AI machine`;
  if (w.state === 'starting') return `Starting${where ? ` · ${where}` : ''} · separate from your AI machine`;
  return 'Off · costs nothing until the Lab needs prompts';
}

const secs = (ms: number) => (ms < 1000 ? 'under a second' : `${Math.round(ms / 1000)} s`);

/** A list of your words to add to and take from. */
function WordList({ id, label, words, onChange, placeholder, tone }: { id: string; label: string; words: string[]; onChange: (w: string[]) => void; placeholder: string; tone: 'keep' | 'never' }) {
  const [typed, setTyped] = useState('');
  const add = (e: FormEvent) => {
    e.preventDefault();
    const more = splitWords(typed, words);
    if (more.length) onChange([...words, ...more]);
    setTyped('');
  };
  return (
    <div className="wr-wordlist" data-tone={tone}>
      <form className="wr-add" onSubmit={add}>
        <label htmlFor={id} className="wr-label">
          {label}
        </label>
        <div className="wr-add-row">
          <TextField id={id} aria-label={label} className="wr-input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={placeholder} autoComplete="off" enterKeyHint="done" />
          <button type="submit" className="btn" disabled={!typed.trim()}>
            <Icon name="plus" size={16} /> Add
          </button>
        </div>
      </form>
      {words.length > 0 ? (
        <ul className="wr-words" aria-label={tone === 'keep' ? 'Your words' : 'Ruled-out words'}>
          {words.map((w, i) => (
            <li key={w}>
              <span className="wr-word" data-k={tone === 'keep' ? i % 6 : undefined} data-tone={tone}>
                {w}
                <button type="button" className="wr-word-x" aria-label={`Remove ${w}`} onClick={() => onChange(words.filter((x) => x !== w))}>
                  <Icon name="close" size={12} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="ai-muted">None yet.</p>
      )}
    </div>
  );
}

function WordsChapter({
  info,
  keywords,
  never,
  saveWords,
  addKeyword,
  addNever,
}: {
  info: WriterInfo;
  keywords: string[];
  never: string[];
  saveWords: (n: { keywords?: string[]; never?: string[]; steer?: boolean }) => void;
  addKeyword: (w: string) => void;
  addNever: (w: string) => void;
}) {
  const [tapTo, setTapTo] = useState<'keep' | 'never'>('keep');
  const prompts = useMemo(() => info.yours.map((y) => y.prompt), [info.yours]);
  const words = useMemo(() => topWords(prompts, 60), [prompts]);
  const phrases = useMemo(() => topPhrases(prompts, 16), [prompts]);
  const has = (w: string) => [...keywords, ...never].some((k) => k.toLowerCase() === w.toLowerCase());
  const tap = (w: string) => (tapTo === 'keep' ? addKeyword(w) : addNever(w));

  return (
    <MagChapter n={2} id="wr-words" title="Your words" dek="Name what you want in the scenes. Every round is built around these words, and they light up in every prompt.">
      <div className="wr-steer">
        <Toggle checked={info.steer} label="Build every round around my words" onChange={(on) => saveWords({ steer: on })} />
        <span>{info.steer ? 'Every round, the Lab’s own included, works your words in.' : 'Your words only light up; rounds are written from your style alone.'}</span>
      </div>
      <WordList id="wr-kw" label="Build scenes around" words={keywords} onChange={(k) => saveWords({ keywords: k })} placeholder="Add words, like: neon, rooftop, slow motion" tone="keep" />
      <WordList id="wr-never" label="Never use" words={never} onChange={(n) => saveWords({ never: n })} placeholder="Words the writer must leave out" tone="never" />

      <div className="wr-cloud-head">
        <p className="o5-kicker">The words you use most</p>
        <Segmented<'keep' | 'never'>
          label="Tapping a word adds it to"
          value={tapTo}
          options={[
            { value: 'keep', label: 'Tap: build around' },
            { value: 'never', label: 'Tap: never use' },
          ]}
          onChange={setTapTo}
        />
      </div>
      <p className="ai-muted">From your {prompts.length} Make prompts: how many prompts each one is in. Tap one to {tapTo === 'keep' ? 'build scenes around it' : 'rule it out'}.</p>
      {words.length === 0 ? (
        <p className="ai-muted">Make a few pictures or videos in Make first.</p>
      ) : (
        <ul className="wr-cloud" aria-label="The words you use most" data-testid="writer-cloud">
          {words.map((w) => (
            <li key={w.word}>
              <button type="button" className="wr-cloud-word" aria-pressed={has(w.word)} disabled={has(w.word)} onClick={() => tap(w.word)} style={{ fontSize: `${Math.round(13 + Math.min(1, w.count / Math.max(1, words[0].count)) * 9)}px` }}>
                {w.word} <span className="wr-count">{w.count}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {phrases.length > 0 && (
        <>
          <p className="o5-kicker">Phrases you repeat</p>
          <ul className="wr-cloud" aria-label="Phrases you repeat">
            {phrases.map((w) => (
              <li key={w.word}>
                <button type="button" className="wr-cloud-word" aria-pressed={has(w.word)} disabled={has(w.word)} onClick={() => tap(w.word)}>
                  {w.word} <span className="wr-count">{w.count}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </MagChapter>
  );
}

type Show = 'all' | 'with' | 'without' | 'own' | 'you';

function LineChapter({ ai, lab, keywords, busy, act, matches, max }: { ai: ReturnType<typeof getLocalAi>; lab: MemeLabState; keywords: string[]; busy: string | null; act: Act; matches: (t: string) => boolean; max: number }) {
  const [show, setShow] = useState<Show>('all');
  const [count, setCount] = useState('10');
  const [note, setNote] = useState('');
  const [own, setOwn] = useState('');
  const [editing, setEditing] = useState<{ id: string; prompt: string } | null>(null);
  const [rewriting, setRewriting] = useState<{ id: string; words: string[]; note: string } | null>(null);
  const [restart, setRestart] = useState(false);
  const queue = lab.queue ?? [];
  const kind = lab.mix === 'pictures' ? 'picture' : 'clip';
  const list = queue
    .map((q, i) => ({ q, i }))
    .filter(({ q }) => matches(q.prompt))
    .filter(({ q }) => {
      const hits = hitsOf(q.prompt, keywords).length;
      if (show === 'with') return hits > 0;
      if (show === 'without') return hits === 0;
      if (show === 'own') return q.by === 'own';
      if (show === 'you') return q.by === 'you';
      return true;
    });

  return (
    <MagChapter n={3} id="wr-line" title="Up next" dek={`Every prompt waiting to be made, in order. ${queue.length} of ${max} places filled.`}>
      <form
        className="wr-write"
        onSubmit={(e) => {
          e.preventDefault();
          void act('write', ai.writeLab({ keep: true, count: Number(count), note: note.trim() || undefined }), () => setNote(''));
        }}
      >
        <div className="wr-row">
          <Segmented
            label="How many to write"
            value={count}
            options={[
              { value: '5', label: '5' },
              { value: '10', label: '10' },
              { value: '20', label: '20' },
            ]}
            onChange={setCount}
          />
          <button type="submit" className="btn primary" disabled={busy === 'write'}>
            <Icon name="sparkle" size={16} /> {busy === 'write' ? 'Writing…' : `Write ${count} more`}
          </button>
        </div>
        <p className="ai-muted">{lab.steer !== false && keywords.length ? `Built around: ${keywords.join(', ')}.` : 'In your style, from your own prompts.'} New ones go to the front.</p>
        <TextField className="wr-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything else for this round (optional)" aria-label="Anything else for this round" autoComplete="off" />
      </form>

      <form
        className="wr-own"
        onSubmit={(e) => {
          e.preventDefault();
          const p = own.trim();
          if (p) void act('own', ai.addLabPrompts({ prompts: [p], kind }), () => setOwn(''));
        }}
      >
        <label htmlFor="wr-own-p" className="wr-label">
          Or write one yourself
        </label>
        <TextArea id="wr-own-p" value={own} onChange={(e) => setOwn(e.target.value)} rows={2} placeholder="Your prompt goes in the line exactly as written, made next" />
        <button type="submit" className="btn" disabled={!own.trim() || busy === 'own'}>
          <Icon name="plus" size={16} /> Put it in the line
        </button>
      </form>

      <div className="wr-filter">
        <Segmented<Show>
          label="Show"
          value={show}
          options={[
            { value: 'all', label: 'All' },
            { value: 'with', label: 'With my words' },
            { value: 'without', label: 'Without' },
            { value: 'own', label: 'Your writer' },
            { value: 'you', label: 'Yours' },
          ]}
          onChange={setShow}
        />
        <p className="ai-muted" data-testid="writer-line-count">
          Showing {list.length} of {queue.length}
        </p>
      </div>

      {list.length === 0 ? (
        <p className="ai-muted">{queue.length ? 'None match.' : 'The writer adds prompts here a moment before they are needed.'}</p>
      ) : (
        <ol className="wr-list" aria-label="Up next">
          {list.map(({ q, i }) => (
            <LineItem
              key={q.id}
              q={q}
              n={i}
              keywords={keywords}
              editing={editing?.id === q.id ? editing : null}
              rewriting={rewriting?.id === q.id ? rewriting : null}
              busy={busy}
              onEdit={() => {
                setRewriting(null);
                setEditing({ id: q.id, prompt: q.prompt });
              }}
              onEditChange={(p) => setEditing({ id: q.id, prompt: p })}
              onEditSave={() => editing && void act('edit', ai.editLabIdea(q.id, { prompt: editing.prompt }), () => setEditing(null))}
              onEditCancel={() => setEditing(null)}
              onRewrite={() => {
                setEditing(null);
                setRewriting({ id: q.id, words: q.keywords?.length ? q.keywords : keywords, note: '' });
              }}
              onRewriteChange={(r) => setRewriting({ id: q.id, ...r })}
              onRewriteGo={() => rewriting && void act(`rewrite-${q.id}`, ai.rewriteLabIdea(q.id, { keywords: rewriting.words, note: rewriting.note.trim() || undefined }), () => setRewriting(null))}
              onRewriteCancel={() => setRewriting(null)}
              onNext={i > 0 ? () => void act('next', ai.makeLabIdeaNext(q.id)) : undefined}
              onDrop={() => void act('drop', ai.removeLabIdea(q.id))}
            />
          ))}
        </ol>
      )}
      {queue.length > 0 && (
        <button type="button" className="btn ghost danger" onClick={() => setRestart(true)}>
          <Icon name="refresh" size={16} /> Start the line over
        </button>
      )}
      {restart && (
        <ConfirmSheet
          title="Start the line over?"
          message={`The ${queue.length} prompts waiting are dropped and a fresh round is written.`}
          confirmLabel="Start over"
          destructive
          onConfirm={() => {
            setRestart(false);
            void act('write', ai.writeLab({ keep: false, count: Number(count) }));
          }}
          onCancel={() => setRestart(false)}
        />
      )}
    </MagChapter>
  );
}

const BY = { own: 'Your writer', site: "Site's writer", you: 'You' } as const;

function LineItem({
  q,
  n,
  keywords,
  editing,
  rewriting,
  busy,
  onEdit,
  onEditChange,
  onEditSave,
  onEditCancel,
  onRewrite,
  onRewriteChange,
  onRewriteGo,
  onRewriteCancel,
  onNext,
  onDrop,
}: {
  q: LabIdea;
  n: number;
  keywords: string[];
  editing: { prompt: string } | null;
  rewriting: { words: string[]; note: string } | null;
  busy: string | null;
  onEdit: () => void;
  onEditChange: (p: string) => void;
  onEditSave: () => void;
  onEditCancel: () => void;
  onRewrite: () => void;
  onRewriteChange: (r: { words: string[]; note: string }) => void;
  onRewriteGo: () => void;
  onRewriteCancel: () => void;
  onNext?: () => void;
  onDrop: () => void;
}) {
  const hits = hitsOf(q.prompt, keywords);
  const [extra, setExtra] = useState('');
  const pool = rewriting ? [...new Set([...keywords, ...rewriting.words])] : [];
  const going = busy === `rewrite-${q.id}`;
  return (
    <li className="wr-card" data-testid="writer-line-item">
      <div className="wr-card-top">
        <span className="wr-n" aria-hidden>
          {String(n + 1).padStart(2, '0')}
        </span>
        <span className="wr-badge">{q.kind === 'clip' ? 'Video' : 'Picture'}</span>
        {q.by && <span className="wr-badge" data-by={q.by}>{BY[q.by]}</span>}
        {hits.length > 0 && (
          <span className="wr-hits" aria-label={`Has ${hits.map((h) => keywords[h]).join(', ')}`}>
            {hits.map((h) => (
              <span key={h} className="wr-hit" data-k={h % 6} aria-hidden />
            ))}
          </span>
        )}
      </div>
      {editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onEditSave();
          }}
        >
          <TextArea value={editing.prompt} onChange={(e) => onEditChange(e.target.value)} rows={4} aria-label="Edit this prompt" autoFocus />
          <div className="wr-actions">
            <button type="submit" className="btn primary" disabled={busy === 'edit'}>
              Save
            </button>
            <button type="button" className="btn" onClick={onEditCancel}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <Censor as="div" text nsfw={isNsfw(q.prompt)}>
          <p className="wr-text">
            <Hi text={q.prompt} keywords={keywords} />
          </p>
        </Censor>
      )}
      {q.from && !editing && <p className="ai-muted wr-from">Built on your prompt: “{short(q.from)}”</p>}
      {rewriting && (
        <div className="wr-rewrite" role="group" aria-label="Rewrite around these words">
          <p className="wr-label">Rewrite it around</p>
          {pool.length > 0 && (
            <ul className="wr-words">
              {pool.map((w) => {
                const on = rewriting.words.some((x) => x.toLowerCase() === w.toLowerCase());
                return (
                  <li key={w}>
                    <button type="button" className="wr-word" data-k={keywords.indexOf(w) >= 0 ? keywords.indexOf(w) % 6 : undefined} aria-pressed={on} onClick={() => onRewriteChange({ ...rewriting, words: on ? rewriting.words.filter((x) => x !== w) : [...rewriting.words, w] })}>
                      {w}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <form
            className="wr-add-row"
            onSubmit={(e) => {
              e.preventDefault();
              const more = splitWords(extra, rewriting.words);
              if (more.length) onRewriteChange({ ...rewriting, words: [...rewriting.words, ...more] });
              setExtra('');
            }}
          >
            <TextField className="wr-input" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="Other words for this one" aria-label="Other words for this one" autoComplete="off" />
            <button type="submit" className="btn" disabled={!extra.trim()}>
              Add
            </button>
          </form>
          <TextField className="wr-input" value={rewriting.note} onChange={(e) => onRewriteChange({ ...rewriting, note: e.target.value })} placeholder="Anything else (optional): slower, at night…" aria-label="Anything else for the rewrite" autoComplete="off" />
          <div className="wr-actions">
            <button type="button" className="btn primary" onClick={onRewriteGo} disabled={going}>
              <Icon name="sparkle" size={16} /> {going ? 'Rewriting…' : 'Rewrite in my style'}
            </button>
            <button type="button" className="btn" onClick={onRewriteCancel}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {!editing && !rewriting && (
        <div className="wr-actions">
          <button type="button" className="btn small" onClick={onRewrite}>
            <Icon name="sparkle" size={14} /> Rewrite
          </button>
          <IconButton icon="pencil" label="Edit this prompt" onClick={onEdit} />
          {onNext && <IconButton icon="arrowUp" label="Make this next" onClick={onNext} />}
          <IconButton icon="trash" label="Drop this prompt" onClick={onDrop} />
        </div>
      )}
    </li>
  );
}

function YoursChapter({ ai, info, keywords, busy, act, matches }: { ai: ReturnType<typeof getLocalAi>; info: WriterInfo; keywords: string[]; busy: string | null; act: Act; matches: (t: string) => boolean }) {
  const [kind, setKind] = useState<'all' | 'clip' | 'picture'>('all');
  const [shown, setShown] = useState(30);
  const list = info.yours.filter((y) => (kind === 'all' || y.kind === kind) && matches(y.prompt));
  const learns = info.learnsFrom?.own ?? 40;
  return (
    <MagChapter n={4} id="wr-yours" title="Your prompts" dek={`What you wrote in Make, newest first. The writer learns your style from the newest ${learns}.`}>
      <div className="wr-filter">
        <Segmented<'all' | 'clip' | 'picture'>
          label="Which of your prompts"
          value={kind}
          options={[
            { value: 'all', label: `All ${info.yours.length}` },
            { value: 'clip', label: `Videos ${info.yours.filter((y) => y.kind === 'clip').length}` },
            { value: 'picture', label: `Pictures ${info.yours.filter((y) => y.kind === 'picture').length}` },
          ]}
          onChange={setKind}
        />
      </div>
      {list.length === 0 ? (
        <p className="ai-muted">{info.yours.length ? 'None match.' : 'Make a few pictures or videos in Make first: the writer learns your style from them.'}</p>
      ) : (
        <ol className="wr-list" aria-label="Your prompts">
          {list.slice(0, shown).map((y) => (
            <li key={y.id} className="wr-card">
              <div className="wr-card-top">
                <span className="wr-badge">{y.kind === 'clip' ? 'Video' : 'Picture'}</span>
                {info.yours.indexOf(y) < learns && <span className="wr-badge" data-by="learn">Teaches the writer</span>}
              </div>
              <Censor as="div" text nsfw={isNsfw(y.prompt)}>
                <p className="wr-text">
                  <Hi text={y.prompt} keywords={keywords} />
                </p>
              </Censor>
              <div className="wr-actions">
                <button type="button" className="btn small" disabled={busy === `more-${y.id}`} onClick={() => void act(`more-${y.id}`, ai.addLabIdea({ prompt: y.prompt, count: 6, kind: y.kind }))}>
                  <Icon name="sparkle" size={14} /> {busy === `more-${y.id}` ? 'Writing…' : '6 more like this'}
                </button>
                <button type="button" className="btn small ghost" onClick={() => void act('again', ai.addLabPrompts({ prompts: [y.prompt], kind: y.kind }))}>
                  <Icon name="refresh" size={14} /> Make it again
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {list.length > shown && (
        <button type="button" className="btn ghost" onClick={() => setShown((s) => s + 30)}>
          Show {Math.min(30, list.length - shown)} more
        </button>
      )}
    </MagChapter>
  );
}

const WHAT: Record<WriterRound['what'], string> = { round: 'Round for the line', multiply: 'More like one of yours', try: 'Test', rewrite: 'Rewrite' };

function HistoryChapter({ rounds }: { rounds: WriterRound[] }) {
  return (
    <MagChapter n={5} id="wr-history" title="Every round" dek="What the writer wrote, when, how fast, and how many had your words.">
      {rounds.length === 0 ? (
        <p className="ai-muted">Nothing written yet on this machine.</p>
      ) : (
        <ul className="wr-rounds" aria-label="Every round" data-testid="writer-rounds">
          {rounds.map((r, i) => (
            <li key={`${r.at}-${i}`} data-failed={r.error ? 'true' : undefined}>
              <div className="wr-round-top">
                <span className="wr-round-what">{WHAT[r.what] ?? r.what}</span>
                <span className="ai-muted">{ago(r.at)}</span>
              </div>
              <p className="wr-round-line">
                {r.error ? (
                  <>Failed: {r.error}</>
                ) : (
                  <>
                    {r.count} {r.kind === 'clip' ? 'video' : 'picture'} prompt{r.count === 1 ? '' : 's'} in {secs(r.ms)} · {r.by === 'own' ? 'your writer' : "the site's writer"}
                    {r.keywords?.length ? ` · ${r.hits ?? 0} with your words` : ''}
                  </>
                )}
              </p>
              {r.keywords?.length ? <p className="ai-muted">Around: {r.keywords.join(', ')}</p> : null}
            </li>
          ))}
        </ul>
      )}
    </MagChapter>
  );
}

const short = (t: string, n = 80) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);

