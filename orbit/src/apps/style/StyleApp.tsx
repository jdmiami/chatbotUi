import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppProps } from '../types';
import { MagChapter, MagContents, MagCover } from '../../ui/Magazine';
import { Icon } from '../../ui/Icon';
import { TextArea, TextField } from '../../ui/TextArea';
import { Censor } from '../../ui/Censor';
import { isNsfw } from '../../ui/nsfw';
import { MachineNotice } from '../../ui/MachineNotice';
import { SpeedChoice, useSpeed } from '../../ui/SpeedChoice';
import { useShell } from '../../state/shell';
import { useScrollDepth } from '../../shell/o5/depth';
import { getLocalAi, type AiMachineStatus, type StudioItem, type StudioJob, type StudioMakerInfo } from '../../services/ai/LocalAi';
import { composeStylePrompt, loadStyles, lookFromPhoto, newLookId, saveStyles, shrinkPhoto, type StyleLook } from '../../services/ai/Styles';
import { VideoSource, type VideoPick } from '../ai/VideoInputs';
import type { GalleryMedia } from '../ai/Gallery';
import '../store/store.css';
import '../ai/ai.css';
import './style.css';

const MAKER = 'vace';
/** The optional second restyler (OmniWeaving): it can be put on the download list before the machine is on. */
const OMNI = 'omniweaving';
const final = (j: StudioJob) => j.status === 'done' || j.status === 'error' || j.status === 'stopped';
const asMedia = (it: StudioItem): GalleryMedia => ({ id: it.id, kind: it.kind, url: it.url, thumbUrl: it.thumbUrl, width: it.width, height: it.height, label: it.prompt, nsfw: it.nsfw === true || isNsfw(it.prompt), seconds: it.seconds });

/**
 * The Style Changer: your product video in a new look. The video (from your phone, your gallery or
 * filmed here), the look (a ready-made tile, your words, a photo's look, or one you saved), then the
 * AI machine restyles it at its best quality (Wan VACE: the clip's edges keep every shape, so the
 * product stays itself while everything takes the look). The result lands in your gallery.
 */
export default function StyleApp({ isActive }: AppProps) {
  const ai = useMemo(() => getLocalAi(), []);
  const toast = useShell((s) => s.toast);
  const scroller = useRef<HTMLDivElement>(null);
  useScrollDepth(scroller, isActive, 'edges');

  const [status, setStatus] = useState<AiMachineStatus | null>(null);
  const [powering, setPowering] = useState(false);
  const speed = useSpeed(status);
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
  const machineOn = status?.state === 'on';

  // The looks: ready-made and yours (from the site, so they work with the machine off).
  const [presets, setPresets] = useState<StyleLook[]>([]);
  const [saved, setSaved] = useState<StyleLook[]>([]);
  const [canSave, setCanSave] = useState(true);
  useEffect(() => {
    loadStyles().then(
      (s) => {
        setPresets(s.presets);
        setSaved(s.saved);
        setCanSave(s.configured);
      },
      () => {
        /* no site behind Orbit (preview): no tiles */
      },
    );
  }, []);

  // The video restyler on the machine, and your gallery's videos.
  const [maker, setMaker] = useState<StudioMakerInfo | null>(null);
  const [omni, setOmni] = useState<StudioMakerInfo | null>(null);
  const [engine, setEngine] = useState<typeof MAKER | typeof OMNI>(MAKER);
  const [items, setItems] = useState<StudioItem[]>([]);
  useEffect(() => {
    if (!machineOn || !isActive) return;
    const load = () => {
      ai.studioMakers().then(
        (m) => {
          setMaker(m.find((x) => x.id === MAKER) ?? null);
          setOmni(m.find((x) => x.id === OMNI) ?? null);
        },
        () => {},
      );
      ai.studioItems().then(setItems, () => {});
    };
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [ai, machineOn, isActive]);

  const [video, setVideo] = useState<VideoPick | null>(null);
  const [product, setProduct] = useState('');
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [words, setWords] = useState('');
  const [photo, setPhoto] = useState<{ src: string; look: string } | null>(null);
  const [reading, setReading] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [jobs, setJobs] = useState<StudioJob[]>([]);
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);

  const picked = [...presets, ...saved].find((s) => s.id === pickedId) ?? null;
  const prompt = composeStylePrompt({ product, look: picked?.prompt, words, fromPhoto: photo?.look });

  const turnOn = async () => {
    setPowering(true);
    try {
      setStatus(await ai.power('start', speed.chosen?.id));
      toast('Turning the AI machine on. The Style Changer is ready in 2–4 minutes.', 'info');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setPowering(false);
    }
  };

  const readPhoto = async (file: File | undefined) => {
    if (!file) return;
    setReading(true);
    setNote(null);
    try {
      const src = await shrinkPhoto(file);
      const look = await lookFromPhoto(src);
      setPhoto({ src, look });
    } catch (err) {
      setNote((err as Error).message);
    } finally {
      setReading(false);
    }
  };

  /** Keep the look as it stands now (tile, words and photo together) under a name. */
  const saveLook = async () => {
    const lookWords = [picked?.prompt, words.trim(), photo?.look].filter(Boolean).join('; ');
    const name = saveName.trim() || picked?.name || 'My look';
    if (!lookWords) return setNote('Pick a look, write one, or copy a photo’s look first.');
    const colors: [string, string] = picked?.colors ?? ['#3a3550', '#8b9cff'];
    const next = [{ id: newLookId(), name: name.slice(0, 40), prompt: lookWords.slice(0, 600), colors, at: Date.now() }, ...saved];
    try {
      const kept = await saveStyles(next);
      setSaved(kept);
      setPickedId(kept[0]?.id ?? null);
      setWords('');
      setPhoto(null);
      setSaveName('');
      toast(`Saved “${name}” to your styles.`, 'success');
    } catch (err) {
      setNote((err as Error).message);
    }
  };
  const removeLook = async (id: string) => {
    try {
      setSaved(await saveStyles(saved.filter((s) => s.id !== id)));
      if (pickedId === id) setPickedId(null);
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  const loadMaker = async (id: string = MAKER) => {
    try {
      const list = await ai.loadStudioMaker(id, true);
      setMaker(list.find((x) => x.id === MAKER) ?? null);
      setOmni(list.find((x) => x.id === OMNI) ?? null);
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  const make = async () => {
    setNote(null);
    if (!machineOn) return setNote('Turn the AI machine on first (at the top).');
    if (!video) return setNote('Add your product video first (step 1).');
    if (!prompt) return setNote('Pick a look first (step 2): a tile, your words, or a photo’s look.');
    setSending(true);
    try {
      const job = await ai.createStudioJob({ kind: 'video', maker: engine, task: 'restyle', quality: 'best', prompt, ...(video.item ? { videoItem: video.item } : { videoUpload: video.upload }) });
      setJobs((j) => [job, ...j]);
    } catch (err) {
      setNote((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  // Jobs being made: asked about every 3 seconds.
  useEffect(() => {
    if (!jobs.some((j) => !final(j))) return;
    const t = setTimeout(() => {
      Promise.all(jobs.map((j) => (final(j) ? Promise.resolve(j) : ai.studioJob(j.id).catch(() => j)))).then(setJobs);
    }, 3000);
    return () => clearTimeout(t);
  }, [ai, jobs]);

  const stop = async (id: string) => {
    try {
      await ai.cancelStudioJob(id);
      setJobs((all) => all.map((j) => (j.id === id ? { ...j, status: 'stopped' } : j)));
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  const chapters = [
    { id: 'sy-video', title: 'Your video' },
    { id: 'sy-look', title: 'The look' },
    { id: 'sy-make', title: 'Make it' },
  ];
  const makerReady = engine === OMNI ? Boolean(omni?.installed) : !maker || maker.installed;
  // OmniWeaving can be put on the download list while the machine is off: it comes down at the next start (nothing runs or is billed now).
  const onList = (status?.picks?.first ?? []).includes(OMNI);
  const [listing, setListing] = useState(false);
  const toggleList = async () => {
    setListing(true);
    setNote(null);
    try {
      const now = status?.picks?.first ?? [];
      const next = now.includes(OMNI) ? now.filter((id) => id !== OMNI) : [...now, OMNI];
      setStatus(await ai.setFirstMakers(next));
      toast(next.includes(OMNI) ? 'OmniWeaving will download the next time your AI machine starts.' : 'OmniWeaving is off the download list.', 'success');
    } catch (err) {
      setNote((err as Error).message);
    } finally {
      setListing(false);
    }
  };

  return (
    <div className="st-app sy-app" data-testid="style">
      <div className="st-scroll mag" ref={scroller}>
        <MagCover kicker="Product videos" title="Style Changer" dek="Your product video, in a new look. The product keeps its shape; everything around it takes the style you pick.">
          {status && status.state === 'off' && (
            <MachineNotice id="style" label="AI machine off">
              <div className="ai-banner" role="status">
                <p>The restyling runs on your AI machine. You can pick your video and your look now; turn the machine on to make it.</p>
                <SpeedChoice {...speed} />
                <button type="button" className="btn primary" onClick={() => void turnOn()} disabled={powering}>
                  {powering ? 'Turning on…' : 'Turn on the AI machine'}
                </button>
              </div>
            </MachineNotice>
          )}
          {status && !machineOn && status.state !== 'off' && <p className="ai-muted">Your AI machine is waking up. You can get everything ready meanwhile.</p>}
          <MagContents chapters={chapters} />
        </MagCover>

        <MagChapter n={1} id="sy-video" title="Your video" dek="The product video to restyle: from your phone, your gallery, or film it now. The first 5 seconds are used.">
          {machineOn ? (
            <VideoSource ai={ai} value={video} onChange={setVideo} onError={(m) => setNote(m)} gallery={items.map(asMedia)} film hint="MP4 or MOV, up to 200 MB. Best: the product in the middle, steady camera." />
          ) : (
            <p className="ai-muted">Adding a video sends it to your AI machine, so it needs to be on.</p>
          )}
          <label className="sy-field">
            <span>What’s the product?</span>
            <TextField value={product} onChange={(e) => setProduct(e.target.value)} placeholder="e.g. a white sneaker, a perfume bottle" aria-label="What’s the product?" maxLength={120} autoComplete="off" />
          </label>
          <p className="ai-muted">Naming it helps the product keep its shape, logo and colours.</p>
        </MagChapter>

        <MagChapter n={2} id="sy-look" title="The look" dek="Tap a look, write your own, or copy the look of a photo. Mix them if you like.">
          {saved.length > 0 && (
            <>
              <p className="o5-kicker">Your styles</p>
              <div className="sy-tiles" role="radiogroup" aria-label="Your styles">
                {saved.map((s) => (
                  <div key={s.id} className="sy-tile-wrap">
                    <LookTile look={s} on={pickedId === s.id} onPick={() => setPickedId(pickedId === s.id ? null : s.id)} />
                    <button type="button" className="sy-tile-x" aria-label={`Remove ${s.name}`} onClick={() => void removeLook(s.id)}>
                      <Icon name="close" size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
          <p className="o5-kicker">Ready-made looks</p>
          <div className="sy-tiles" role="radiogroup" aria-label="Ready-made looks">
            {presets.map((s) => (
              <LookTile key={s.id} look={s} on={pickedId === s.id} onPick={() => setPickedId(pickedId === s.id ? null : s.id)} />
            ))}
          </div>

          <label className="sy-field">
            <span>In your words</span>
            <TextArea value={words} onChange={(e) => setWords(e.target.value)} placeholder="e.g. on a marble counter, morning sun, steam rising" aria-label="The look in your words" rows={3} maxLength={600} />
          </label>

          <div className="sy-photo">
            <p className="o5-kicker">Copy a photo’s look</p>
            {photo ? (
              <div className="sy-photo-row">
                <img src={photo.src} alt="The photo whose look is copied" />
                <div className="sy-photo-words">
                  <TextArea value={photo.look} onChange={(e) => setPhoto({ ...photo, look: e.target.value })} aria-label="The photo’s look in words" rows={3} maxLength={600} />
                  <button type="button" className="btn small ghost" onClick={() => setPhoto(null)}>
                    Remove the photo
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="btn ghost" disabled={reading} onClick={() => photoInput.current?.click()}>
                <Icon name="image" size={18} /> {reading ? 'Reading its look…' : 'Pick a photo'}
              </button>
            )}
            <input
              ref={photoInput}
              type="file"
              accept="image/*"
              hidden
              aria-label="Photo to copy the look of"
              onChange={(e) => {
                void readPhoto(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>

          {canSave && (
            <div className="sy-save">
              <TextField value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder="Name this look" aria-label="Name this look" maxLength={40} autoComplete="off" />
              <button type="button" className="btn ghost" onClick={() => void saveLook()} disabled={!picked && !words.trim() && !photo}>
                <Icon name="save" size={16} /> Save to my styles
              </button>
            </div>
          )}
        </MagChapter>

        <MagChapter n={3} id="sy-make" title="Make it" dek="Best look: the machine takes extra care, so it takes a few minutes longer than a quick edit. You can leave this page; it lands in your gallery.">
          <fieldset className="sy-engine">
            <legend>Which restyler</legend>
            <label className="sy-engine-opt">
              <input type="radio" name="sy-engine" checked={engine === MAKER} onChange={() => setEngine(MAKER)} />
              <span>
                <strong>Best look (recommended)</strong>
                <small>Keeps every shape of your product. Tried and tested here.</small>
              </span>
            </label>
            <label className="sy-engine-opt">
              <input type="radio" name="sy-engine" checked={engine === OMNI} onChange={() => setEngine(OMNI)} />
              <span>
                <strong>OmniWeaving (optional, experimental)</strong>
                <small>A second restyler that follows one sentence. About 75 GB, never run here yet, and slower. Not licensed in the EU, UK or South Korea.</small>
              </span>
            </label>
          </fieldset>
          {engine === OMNI && !machineOn && (
            <div className="ai-banner" role="status" data-testid="style-omni-list">
              {onList ? (
                <p>OmniWeaving will download the next time your AI machine starts. Nothing is running or billed now.</p>
              ) : (
                <p>Put OmniWeaving on the download list now, before the machine is on. The 75 GB comes down when you next turn it on; nothing is started or billed by this.</p>
              )}
              <button type="button" className="btn" onClick={() => void toggleList()} disabled={listing}>
                {onList ? 'Take it off the list' : 'Download it at next start'}
              </button>
            </div>
          )}
          {engine === OMNI && machineOn && !omni?.installed && (
            <div className="ai-banner" role="status">
              {!omni ? (
                <p>OmniWeaving arrives on your AI machine the next time it restarts.</p>
              ) : omni.needsToken ? (
                <p>OmniWeaving needs a Hugging Face token on the AI machine that has accepted the FLUX.1 Redux licence.</p>
              ) : omni.wanted ? (
                <p>Getting OmniWeaving ready on your AI machine: {omni.percent || 0}%{omni.setup ? ` · ${omni.setup}` : ''}.</p>
              ) : (
                <>
                  <p>OmniWeaving isn’t on your AI machine yet (a one-time download of about 75 GB).</p>
                  <button type="button" className="btn" onClick={() => void loadMaker(OMNI)}>
                    Get it ready
                  </button>
                </>
              )}
            </div>
          )}
          <ul className="sy-sum" aria-label="What will be made">
            <li>
              <span>Video</span>
              <span>{video ? video.label : 'none yet'}</span>
            </li>
            <li>
              <span>Product</span>
              <span>{product.trim() || 'not named'}</span>
            </li>
            <li>
              <span>Look</span>
              <span>{[picked?.name, words.trim() && 'your words', photo && 'a photo’s look'].filter(Boolean).join(' + ') || 'none yet'}</span>
            </li>
          </ul>
          {engine === MAKER && machineOn && maker && !maker.installed && (
            <div className="ai-banner" role="status">
              {maker.wanted ? (
                <p>Getting the video restyler ready on your AI machine: {maker.percent || 0}%.</p>
              ) : (
                <>
                  <p>The video restyler isn’t on your AI machine yet (a one-time download).</p>
                  <button type="button" className="btn" onClick={() => void loadMaker(MAKER)}>
                    Get it ready
                  </button>
                </>
              )}
            </div>
          )}
          <div className="sy-acts">
            <button type="button" className="btn primary" onClick={() => void make()} disabled={sending || !makerReady}>
              <Icon name="sparkle" size={18} /> {sending ? 'Sending…' : 'Restyle my video'}
            </button>
          </div>
          {note && (
            <p className="ai-error" role="alert">
              {note}
            </p>
          )}
          {jobs.length > 0 && (
            <ul className="sy-jobs" aria-label="Being made">
              {jobs.map((j) => (
                <li key={j.id} className="sy-job">
                  {j.status === 'done' && j.item ? (
                    <>
                      <Censor as="div" className="sy-out" markId={j.item.id} nsfw={j.item.nsfw === true}>
                        <video src={j.item.url} controls playsInline loop aria-label="Your restyled video" />
                      </Censor>
                      <p className="ai-muted">Done. It’s in your gallery too.</p>
                    </>
                  ) : j.status === 'error' ? (
                    <p className="ai-error">{j.error || 'It did not work.'}</p>
                  ) : j.status === 'stopped' ? (
                    <p className="ai-muted">Stopped.</p>
                  ) : (
                    <>
                      <p>{j.position ? (j.position === 1 ? 'Next in line' : `${nth(j.position)} in line`) : j.status === 'running' ? 'Restyling…' : 'Waiting…'}{j.etaSeconds ? ` · about ${Math.max(1, Math.round(j.etaSeconds / 60))} min` : ''}</p>
                      <div className="sy-prog" role="progressbar" aria-valuenow={j.progress || 0} aria-valuemin={0} aria-valuemax={100} aria-label="Progress">
                        <span style={{ width: `${j.progress || 0}%` }} />
                      </div>
                      <button type="button" className="btn small ghost" onClick={() => void stop(j.id)}>
                        Stop
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </MagChapter>
      </div>
    </div>
  );
}

/** 2nd, 3rd, 11th… */
const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

function LookTile({ look, on, onPick }: { look: StyleLook; on: boolean; onPick: () => void }) {
  return (
    <button type="button" className="sy-tile" role="radio" aria-checked={on} onClick={onPick} style={{ backgroundImage: `linear-gradient(140deg, ${look.colors[0]}, ${look.colors[1]})` }}>
      <span className="sy-tile-name">{look.name}</span>
      {look.blurb && <span className="sy-tile-blurb">{look.blurb}</span>}
      {on && (
        <span className="sy-tile-check" aria-hidden>
          <Icon name="check" size={14} />
        </span>
      )}
    </button>
  );
}
