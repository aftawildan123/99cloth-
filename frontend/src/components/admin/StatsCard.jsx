import React from 'react';

export default function StatsCard({ label, value, accent = 'text-text' }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-5 min-w-0">
      <p className="font-mono text-xs uppercase tracking-widest text-muted">{label}</p>
      <p className={`mt-2 font-display text-2xl sm:text-3xl xl:text-4xl tracking-wide leading-tight break-words ${accent}`}>
        {value}
      </p>
    </div>
  );
}
