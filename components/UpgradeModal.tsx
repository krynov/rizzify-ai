'use client';

import { useEffect, useState } from 'react';
import { X, Crown, Check } from 'lucide-react';

const TIERS = [
  {
    id: 'weekly',
    name: 'Weekly',
    price: '$3.99',
    per: '/week',
    tag: 'Try it out',
    perks: ['Unlimited generations', 'All tones + spice levels', 'Screenshot + bio modes'],
  },
  {
    id: 'monthly',
    name: 'Monthly',
    price: '$7.99',
    per: '/month',
    tag: 'Most popular',
    perks: ['Everything in Weekly', 'Priority AI speed', 'New features first'],
    highlight: true,
  },
  {
    id: 'lifetime',
    name: 'Lifetime',
    price: '$24.99',
    per: 'once',
    tag: 'Best value',
    perks: ['Pay once, use forever', 'All future updates', 'Founder badge'],
  },
];

export default function UpgradeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [billing, setBilling] = useState<'weekly' | 'monthly' | 'lifetime'>('monthly');

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    if (open) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const tier = TIERS.find((t) => t.id === billing)!;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        className="animate-pop glass-card w-full max-w-md rounded-t-3xl border-white/10 p-6 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-black">
              <Crown size={18} />
            </span>
            <div>
              <h3 className="text-lg font-bold">Upgrade to Pro</h3>
              <p className="text-xs text-zinc-400">Your 3 free replies are done. Go unlimited.</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-full p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white">
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2">
          {TIERS.map((t) => (
            <button
              key={t.id}
              onClick={() => setBilling(t.id as 'weekly' | 'monthly' | 'lifetime')}
              className={
                'rounded-xl border px-2 py-3 text-center transition ' +
                (billing === t.id
                  ? 'border-fuchsia-500 bg-fuchsia-500/10'
                  : 'border-white/10 bg-white/5 hover:border-white/25')
              }
            >
              <div className="text-xs font-semibold">{t.name}</div>
              <div className="mt-1 text-sm font-bold">{t.price}</div>
              <div className="text-[10px] text-zinc-400">{t.per}</div>
            </button>
          ))}
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-fuchsia-300">{tier.tag}</span>
            <span className="text-sm font-bold">
              {tier.price} <span className="text-xs font-normal text-zinc-400">{tier.per}</span>
            </span>
          </div>
          <ul className="mt-2 space-y-1.5">
            {tier.perks.map((p) => (
              <li key={p} className="flex items-center gap-2 text-xs text-zinc-300">
                <Check size={13} className="text-emerald-400" /> {p}
              </li>
            ))}
          </ul>
        </div>

        <button
          className="btn-hero mt-5 w-full rounded-xl py-3 text-sm font-bold"
          onClick={() => alert('Payments are not wired up yet — this MVP is running in demo mode.')}
        >
          Continue to Payment
        </button>
        <p className="mt-3 text-center text-[10px] leading-relaxed text-zinc-500">
          Demo checkout — no real charge. For entertainment and communication assistance only.
        </p>
      </div>
    </div>
  );
}
