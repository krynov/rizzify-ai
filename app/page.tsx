'use client';

import { useEffect, useRef, useState } from 'react';
import { MessageSquareText, Sparkles, UploadCloud, X, Flame, Zap } from 'lucide-react';
import GenerateCard from '@/components/GenerateCard';
import UpgradeModal from '@/components/UpgradeModal';
import Footer from '@/components/Footer';

const TONES = ['Playful & Witty', 'Flirty & Bold', 'Casual & Chill', 'Savage / Teasing', 'Desi / Roman Urdu'];
const FREE_LIMIT = 3;
const CREDITS_KEY = 'plugai_credits_v1';
const SPICE_LABELS: Record<number, string> = {
  1: 'Safe & Sweet',
  2: 'Soft',
  3: 'Smooth',
  4: 'Bold',
  5: 'Extra Spicy',
};

type Reply = { text: string; vibe: string };
type Result = { replies: Reply[]; vibeRead: string; tip: string; herLastMessage: string };

async function compressImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('bad image'));
      i.src = url;
    });
    const maxW = 800;
    const scale = Math.min(1, maxW / (img.naturalWidth || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.7);
  } catch {
    return await new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ''));
      r.onerror = () => resolve('');
      r.readAsDataURL(file);
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function Home() {
  const [tab, setTab] = useState<'screenshot' | 'opener'>('screenshot');
  const [tone, setTone] = useState(TONES[0]);
  const [spice, setSpice] = useState(3);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [bio, setBio] = useState('');

  const [credits, setCredits] = useState<number | null>(null);
  const [pro, setPro] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [dragging, setDragging] = useState(false);

  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CREDITS_KEY);
      if (raw === null) setCredits(FREE_LIMIT);
      else setCredits(Math.max(0, parseInt(raw, 10) || 0));
      setPro(localStorage.getItem('plugai_pro_v1') === '1');
    } catch {
      setCredits(FREE_LIMIT);
    }
  }, []);

  function spendCreditOnSuccess() {
    if (pro) return;
    setCredits((c) => {
      const next = Math.max(0, (c ?? FREE_LIMIT) - 1);
      try { localStorage.setItem(CREDITS_KEY, String(next)); } catch { /* noop */ }
      return next;
    });
  }

  function pickFile(f: File | null) {
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      setError('That file is not an image. Upload a chat screenshot (JPG / PNG).');
      return;
    }
    setError('');
    setResult(null);
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
  }

  function removeImage() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl('');
    if (fileInput.current) fileInput.current.value = '';
  }

  async function generate(opts?: { single?: boolean; exclude?: string[]; replaceIndex?: number }) {
    if (loading) return;
    setError('');

    if (tab === 'screenshot' && !file && !opts?.single) {
      setError('Upload a chat screenshot first — drag it in or tap the box.');
      return;
    }
    if (tab === 'opener' && bio.trim().length < 4) {
      setError('Paste her bio or describe the situation first.');
      return;
    }
    if (!pro && credits !== null && credits <= 0) {
      setShowUpgrade(true);
      return;
    }

    setLoading(true);
    if (!opts?.single) setResult(null);

    try {
      let payload: Record<string, unknown>;
      if (tab === 'screenshot') {
        let imageData = '';
        if (opts?.single) {
          imageData = sessionStorage.getItem('plugai_last_image') || '';
        } else {
          imageData = await compressImage(file!);
          try { sessionStorage.setItem('plugai_last_image', imageData); } catch { /* noop */ }
        }
        payload = { mode: 'screenshot', tone, spice, imageBase64: imageData, exclude: opts?.exclude || [] };
      } else {
        payload = { mode: 'opener', tone, spice, bio, exclude: opts?.exclude || [] };
      }
      if (opts?.single) payload.single = true;

      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.ok) {
        setError(data.detail ? `${data.error || 'Something went wrong.'} (${data.detail})` : (data.error || 'Something went wrong. Please try again.'));
        return;
      }

      spendCreditOnSuccess();

      const newReplies: Reply[] = Array.isArray(data.replies)
        ? data.replies
            .map((r: unknown) =>
              typeof r === 'string'
                ? { text: r, vibe: '' }
                : { text: String((r as any)?.text || ''), vibe: String((r as any)?.vibe || '') },
            )
            .filter((r: Reply) => r.text)
        : [];

      if (opts?.single && opts.replaceIndex !== undefined) {
        setResult((prev) => {
          if (!prev) return prev;
          const replies = [...prev.replies];
          if (newReplies[0]?.text) replies[opts.replaceIndex!] = newReplies[0];
          return { ...prev, replies };
        });
      } else {
        setResult({
          replies: newReplies,
          vibeRead: String(data.vibeRead || ''),
          tip: String(data.tip || ''),
          herLastMessage: String(data.herLastMessage || ''),
        });
      }
    } catch {
      setError('Network hiccup — check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  const outOfCredits = pro ? false : credits !== null && credits <= 0;

  return (
    <main className="min-h-screen">
      <section className="mx-auto max-w-3xl px-4 pt-16 text-center sm:pt-20">
        <div className="animate-rise inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-fuchsia-300">
          <Sparkles size={13} /> AI-powered · Gemini 2.5 Flash
        </div>
        <h1 className="animate-rise mt-5 bg-gradient-to-r from-white via-fuchsia-200 to-purple-300 bg-clip-text text-4xl font-extrabold leading-tight text-transparent sm:text-6xl" style={{ animationDelay: '60ms' }}>
          Never get left on read again.
        </h1>
        <p className="animate-rise mx-auto mt-4 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base" style={{ animationDelay: '120ms' }}>
          Upload a chat screenshot or bio and get instant, natural replies — written in your vibe, in seconds.
        </p>
        {credits !== null && !pro && (
          <div className="animate-rise mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs text-zinc-300" style={{ animationDelay: '160ms' }}>
            <Flame size={13} className={outOfCredits ? 'text-red-400' : 'text-fuchsia-400'} />
            {outOfCredits ? (
              <span>Free replies used — <button onClick={() => setShowUpgrade(true)} className="font-bold text-fuchsia-300 underline underline-offset-2">Upgrade to Pro</button></span>
            ) : (
              <span><b className="text-white">{credits}/{FREE_LIMIT}</b> Free Replies Left</span>
            )}
          </div>
        )}
        {pro && (
          <div className="animate-rise mt-5 inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-4 py-1.5 text-xs font-semibold text-amber-300">
            <Zap size={13} /> PRO · Unlimited generations
          </div>
        )}
      </section>

      <section className="mx-auto mt-10 max-w-3xl px-4">
        <div className="glass-card animate-rise rounded-3xl p-4 sm:p-6" style={{ animationDelay: '200ms' }}>
          {/* Tabs */}
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-black/40 p-1">
            <button
              onClick={() => { setTab('screenshot'); setError(''); }}
              className={
                'flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ' +
                (tab === 'screenshot' ? 'bg-gradient-to-r from-fuchsia-600 to-purple-600 text-white shadow-lg' : 'text-zinc-400 hover:text-white')
              }
            >
              <MessageSquareText size={16} /> Chat Reply (Screenshot)
            </button>
            <button
              onClick={() => { setTab('opener'); setError(''); }}
              className={
                'flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ' +
                (tab === 'opener' ? 'bg-gradient-to-r from-fuchsia-600 to-purple-600 text-white shadow-lg' : 'text-zinc-400 hover:text-white')
              }
            >
              <Sparkles size={16} /> Pickup Line / Opener
            </button>
          </div>

          {/* Tab content */}
          {tab === 'screenshot' ? (
            <div className="mt-5">
              {previewUrl ? (
                <div className="relative overflow-hidden rounded-2xl border border-white/10">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt="Chat screenshot preview" className="max-h-96 w-full object-contain bg-black/50" />
                  <button
                    onClick={removeImage}
                    className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur transition hover:bg-red-600"
                  >
                    <X size={13} /> Remove
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => fileInput.current?.click()}
                  onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    pickFile(e.dataTransfer.files?.[0] || null);
                  }}
                  className={
                    'flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition ' +
                    (dragging ? 'border-fuchsia-400 bg-fuchsia-500/10' : 'border-white/15 bg-white/[0.03] hover:border-fuchsia-400/50 hover:bg-white/[0.06]')
                  }
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-600 to-purple-600">
                    <UploadCloud size={22} />
                  </span>
                  <p className="mt-3 text-sm font-semibold">Drag & drop her chat screenshot</p>
                  <p className="mt-1 text-xs text-zinc-500">or tap to browse · Instagram, WhatsApp, TikTok DMs · JPG / PNG</p>
                </div>
              )}
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => pickFile(e.target.files?.[0] || null)}
              />
            </div>
          ) : (
            <div className="mt-5">
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={5}
                maxLength={2500}
                placeholder={'Paste her dating profile bio… or describe the situation, e.g.\n"Loves coffee, hiking and her dog. Bio says \'ask me about my chai obsession\'"'}
                className="w-full resize-none rounded-2xl border border-white/10 bg-black/40 px-4 py-3.5 text-sm leading-relaxed text-white placeholder:text-zinc-600 focus:border-fuchsia-400/60 focus:outline-none"
              />
              <p className="mt-1.5 text-right text-[11px] text-zinc-600">{bio.length}/2500</p>
            </div>
          )}

          {/* Controls */}
          <div className="mt-5">
            <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">Tone</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {TONES.map((t) => (
                <button
                  key={t}
                  onClick={() => setTone(t)}
                  className={
                    'rounded-full border px-3.5 py-1.5 text-xs font-medium transition ' +
                    (tone === t
                      ? 'border-fuchsia-400 bg-fuchsia-500/15 text-fuchsia-200'
                      : 'border-white/10 bg-white/5 text-zinc-400 hover:border-white/25 hover:text-white')
                  }
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">Spice Level</p>
              <p className="text-xs font-semibold text-fuchsia-300">{spice}/5 · {SPICE_LABELS[spice]}</p>
            </div>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={spice}
              onChange={(e) => setSpice(parseInt(e.target.value, 10))}
              className="mt-3 w-full"
            />
            <div className="mt-1 flex justify-between text-[10px] text-zinc-600">
              <span>Safe & Sweet</span>
              <span>Extra Spicy</span>
            </div>
          </div>

          {error && (
            <div className="animate-pop mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {error}
            </div>
          )}

          <button
            onClick={() => generate()}
            disabled={loading || outOfCredits}
            className="btn-hero mt-6 flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-sm font-bold text-white"
          >
            {loading ? (
              <>
                <span className="flex gap-1">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-white" style={{ animationDelay: `${i * 120}ms` }} />
                  ))}
                </span>
                Writing your lines…
              </>
            ) : outOfCredits ? (
              'Upgrade to Pro to keep going'
            ) : (
              <>
                <Sparkles size={16} />
                {tab === 'screenshot' ? 'Generate Replies' : 'Generate Openers'}
              </>
            )}
          </button>
        </div>

        {/* Output */}
        <div className="mt-6 space-y-3">
          {loading && !result?.replies.length &&
            [0, 1, 2].map((i) => (
              <div key={i} className="glass-card rounded-2xl p-5">
                <div className="skeleton-line h-3 w-24 rounded" />
                <div className="skeleton-line mt-4 h-4 w-full rounded" />
                <div className="skeleton-line mt-2 h-4 w-4/5 rounded" />
              </div>
            ))}

          {result?.herLastMessage && (
            <div className="animate-rise rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs text-zinc-400">
              <span className="font-semibold text-zinc-200">Last message from her:</span>{' '}
              “{result.herLastMessage}”
            </div>
          )}

          {result?.vibeRead && (
            <div className="animate-rise rounded-2xl border border-fuchsia-500/25 bg-gradient-to-r from-fuchsia-500/10 to-purple-500/10 px-4 py-3 text-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-fuchsia-300">Her vibe · </span>
              <span className="text-zinc-200">{result.vibeRead}</span>
              {result.tip && (
                <p className="mt-1 text-xs text-zinc-400"><b className="text-zinc-300">Tip:</b> {result.tip}</p>
              )}
            </div>
          )}

          {result?.replies.map((r, i) => (
            <GenerateCard
              key={r.text + i}
              text={r.text}
              vibe={r.vibe}
              index={i}
              onRegenerate={outOfCredits && !pro ? undefined : (idx) => generate({
                single: true,
                exclude: result.replies.map((x) => x.text),
                replaceIndex: idx,
              })}
            />
          ))}

          {!loading && !result?.replies.length && (
            <p className="py-4 text-center text-xs text-zinc-600">
              Your 3 tailored replies will appear here — strongest first. Tap Copy, or Regenerate any card you don&apos;t like.
            </p>
          )}
        </div>
      </section>

      <Footer />
      <UpgradeModal open={showUpgrade} onClose={() => setShowUpgrade(false)} />
    </main>
  );
}
