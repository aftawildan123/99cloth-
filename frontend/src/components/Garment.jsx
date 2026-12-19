import React from 'react';

export default function Garment({ code = '', category = '', className = 'w-24 h-28 text-muted' }) {
  const upper = `${code} ${category}`.toUpperCase();

  if (upper.includes('LANYARD') || upper.includes('ID_CARD') || upper.includes('MERCHANDISE')) {
    return (
      <svg className={className} viewBox="0 0 80 96" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <path d="M28 10L40 34L52 10" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="35" y="34" width="10" height="8" rx="1.5" />
        <rect x="22" y="42" width="36" height="44" rx="3" />
        <circle cx="40" cy="56" r="6" />
        <path d="M30 74H50" strokeLinecap="round" />
      </svg>
    );
  }

  if (upper.includes('JAKET') || upper.includes('CATTLEPACK')) {
    return (
      <svg className={className} viewBox="0 0 80 96" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <path d="M26 16L10 28L16 64H24V82H56V64H64L70 28L54 16H46L40 24L34 16H26Z" strokeLinejoin="round" />
        <path d="M40 24V82" strokeLinecap="round" />
        <path d="M29 46H35M45 46H51" strokeLinecap="round" />
      </svg>
    );
  }

  if (upper.includes('VEST')) {
    return (
      <svg className={className} viewBox="0 0 80 96" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <path d="M24 16H32L40 28L48 16H56L62 36L56 44V82H24V44L18 36L24 16Z" strokeLinejoin="round" />
        <path d="M40 28V82" strokeLinecap="round" />
      </svg>
    );
  }

  if (upper.includes('PDH') || upper.includes('PDL') || upper.includes('SERAGAM') || upper.includes('ALMAMATER')) {
    return (
      <svg className={className} viewBox="0 0 80 96" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <path d="M26 16L10 26L14 54L22 52V82H58V52L66 54L70 26L54 16H47L40 24L33 16H26Z" strokeLinejoin="round" />
        <path d="M40 24V82" strokeLinecap="round" />
        <rect x="27" y="34" width="9" height="10" rx="1" />
        <rect x="44" y="34" width="9" height="10" rx="1" />
      </svg>
    );
  }

  return (
    <svg className={className} viewBox="0 0 80 96" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <path d="M26 16L10 26L16 38L22 34V82H58V34L64 38L70 26L54 16H47C45.5 21 43 23 40 23C37 23 34.5 21 33 16H26Z" strokeLinejoin="round" />
    </svg>
  );
}
