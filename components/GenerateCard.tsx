'use client';

import { useState } from 'react';
import { Copy, Check, RefreshCw } from 'lucide-react';

export default function GenerateCard({
  text,
  index,
  onRegenerate,
}: {
  text: string;
  index: number;
  onRegenerate?: (index: number) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch { /* noop */ }
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  async function regen() {
    if (!onRegenerate || busy) return;
    setBusy(true);
    try { await onRegenerate(index); } finally { setBusy(false); }
  }

  return (
    <div
      className="animate-rise glass-card group rounded-2xl p-4 sm:p-5 transition-colors hover:border-white/20"
      style={{ animationDelay: `${index * 90}ms` }}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] font-bold tracking-widest text-fuchsia-300/80">
          {index === 0 ? '★ BEST PICK' : `OPTION ${index + 1}`}
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={regen}
            disabled={busy}
            title="Regenerate this card"
            className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
          >
            <RefreshCw size={13} className={busy ? 'animate-spin' : ''} />
            {busy ? '...' : 'Regenerate'}
          </button>
          <button
            onClick={copy}
            className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-fuchsia-600 to-purple-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:brightness-110"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-zinc-100">{text}</p>
    </div>
  );
}
