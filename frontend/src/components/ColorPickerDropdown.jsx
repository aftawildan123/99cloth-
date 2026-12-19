import React, { useEffect, useMemo, useRef, useState } from 'react';

const EXACT_SWATCHES = {
  // Katalog resmi Cotton Combed BCI Supersoft (Nirwana Textile)
  '01 - white bluish': '#f4f7fb',
  '02 - white netral': '#ecebe4',
  '03 - black nt': '#0b0c0e',
  '04 - navy': '#172743',
  '05 - red': '#d12627',
  '06 - heart red': '#6b2024',
  '07 - burgundy': '#4c1e22',
  '08 - brick red': '#882c22',
  '10 - olive': '#4e4e2a',
  '12 - lilac nt': '#b395c7',
  '13 - peach': '#e4c3b6',
  '14 - misty 71': '#9faeb2',
  '15 - dark grey': '#323438',
  '16 - baby yellow': '#f3e595',
  '17 - lemon': '#dec922',
  '19 - brown': '#8a5d2e',
  '20 - beige': '#cbbba4',
  '21 - bleached aqua': '#bce0dc',
  '22 - turquoise': '#0b5cc2',
  '24 - baby pink': '#dc96c4',
  '26 - orange': '#d7501b',
  '27 - coffee': '#33201b',
  '29 - benhur': '#312f8f',
  '30 - tosca': '#168576',
  '31 - fuji green': '#05b04f',
  '32 - dark purple': '#3c2150',
  '33 - indigo blue': '#2c3068',
  '35 - fanta': '#d2175c',
  '36 - dusty pink': '#aa8294',
  '44 - grey': '#a7a89f',
  '49 - green olive': '#6e7238',
  '51 - pastel green': '#7a917d',
  '55 - sand': '#c69356',
  '67 - ocean blue': '#2994c9',
  '69 - deep blue': '#28456c',
  '77 - teal blue': '#0d313d',
  '81 - viva magenta': '#6a1247',
  '83 - forest green': '#3f513b',
  '88 - cinnamon': '#6c3416',
  '90 - royal benhur': '#19358e',
  '92 - sky blue': '#89bfd3',
  '95 - lime': '#b2cc60',
  '96 - cream': '#dfded0',
  '97 - khaky': '#949386',
  '98 - milk tea': '#b5a27a',
  '99 - dessert taupe': '#645943',
  '102 - red f-1': '#a91b22',
  'green sage': '#848667',
  'military green': '#484d2c',

  // Warna umum konveksi
  'abu misty': '#b8bcc4',
  'abu tua': '#4b5563',
  'biru benhur': '#1d4ed8',
  'biru muda': '#7dd3fc',
  'coklat kopi': '#4e342e',
  'hijau army': '#4b5320',
  'hijau tosca': '#14b8a6',
  hitam: '#111827',
  'krem / khaki': '#d6c6a5',
  krem: '#e5d5b5',
  khaki: '#c3b091',
  'kuning kunyit': '#d99b00',
  'merah cabe': '#dc2626',
  'merah maroon': '#6d1b2d',
  navy: '#1b264f',
  oranye: '#f97316',
  putih: '#ffffff',
  ungu: '#6d28d9',
};

const KEYWORD_SWATCHES = [
  ['navy', '#172743'],
  ['benhur', '#1d4ed8'],
  ['sky blue', '#89bfd3'],
  ['ocean', '#2994c9'],
  ['teal', '#0d313d'],
  ['biru muda', '#7dd3fc'],
  ['biru', '#2563eb'],
  ['indigo', '#2c3068'],
  ['turquoise', '#0b5cc2'],
  ['army', '#4b5320'],
  ['military', '#484d2c'],
  ['forest', '#3f513b'],
  ['olive', '#6e7238'],
  ['tosca', '#168576'],
  ['aqua', '#bce0dc'],
  ['sage', '#848667'],
  ['lime', '#b2cc60'],
  ['mint', '#6ee7b7'],
  ['green', '#15803d'],
  ['hijau', '#15803d'],
  ['burgundy', '#4c1e22'],
  ['maroon', '#6d1b2d'],
  ['magenta', '#6a1247'],
  ['fanta', '#d2175c'],
  ['brick', '#882c22'],
  ['cabe', '#dc2626'],
  ['red', '#d12627'],
  ['merah', '#dc2626'],
  ['dusty pink', '#aa8294'],
  ['pink', '#dc96c4'],
  ['peach', '#e4c3b6'],
  ['lemon', '#dec922'],
  ['kunyit', '#d99b00'],
  ['yellow', '#f3e595'],
  ['kuning', '#eab308'],
  ['oranye', '#f97316'],
  ['orange', '#d7501b'],
  ['cinnamon', '#6c3416'],
  ['coffee', '#33201b'],
  ['kopi', '#4e342e'],
  ['brown', '#8a5d2e'],
  ['coklat', '#795548'],
  ['sand', '#c69356'],
  ['milk tea', '#b5a27a'],
  ['taupe', '#645943'],
  ['beige', '#cbbba4'],
  ['cream', '#dfded0'],
  ['krem', '#d6c6a5'],
  ['khak', '#949386'],
  ['misty', '#9faeb2'],
  ['dark grey', '#323438'],
  ['grey', '#a7a89f'],
  ['abu', '#6b7280'],
  ['lilac', '#b395c7'],
  ['purple', '#3c2150'],
  ['ungu', '#6d28d9'],
  ['black', '#0b0c0e'],
  ['hitam', '#111827'],
  ['white', '#f4f7fb'],
  ['putih', '#ffffff'],
];

const COLOR_CATALOG_LINKS = [
  { slug: 'cotton-combed', label: 'Cotton Combed' },
  { slug: 'nagata-drill', label: 'Nagata Drill' },
  { slug: 'american-drill', label: 'American Drill' },
  { slug: 'japan-drill', label: 'Japan Drill' },
];

export function getColorSwatchStyle(colorName) {
  const normalized = String(colorName || '').trim().toLowerCase();
  if (!normalized) return null;

  if (normalized.includes('custom')) {
    return {
      background:
        'conic-gradient(from 0deg, #ef4444, #f59e0b, #22c55e, #3b82f6, #a855f7, #ec4899, #ef4444)',
    };
  }

  if (EXACT_SWATCHES[normalized]) {
    return { backgroundColor: EXACT_SWATCHES[normalized] };
  }

  for (const [keyword, hex] of KEYWORD_SWATCHES) {
    if (normalized.includes(keyword)) {
      return { backgroundColor: hex };
    }
  }

  return {
    background: 'linear-gradient(135deg, var(--color-line), var(--color-muted))',
  };
}

export default function ColorPickerDropdown({
  id,
  value,
  onChange,
  colors = [],
  customValue = 'Custom (Sesuai Desain)',
  customLabel = 'Custom (Sesuai Desain)',
  placeholder = 'Pilih warna...',
  surfaceClass = 'bg-bg',
  showCatalogLinks = true,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const rootRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    setTimeout(() => searchInputRef.current?.focus(), 0);
    const handleOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const options = useMemo(
    () => [
      ...colors.map((c) => ({ value: c, label: c })),
      ...(customValue ? [{ value: customValue, label: customLabel }] : []),
    ],
    [colors, customValue, customLabel]
  );

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [options, search]);

  const selected = options.find((opt) => opt.value === value);
  const selectedSwatch = selected ? getColorSwatchStyle(selected.label) : null;

  return (
    <div ref={rootRef} className="space-y-2">
      <div className="relative">
        <button
          id={id}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => {
            setOpen((v) => !v);
            setSearch('');
          }}
          className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-line ${surfaceClass} text-sm text-text flex items-center justify-between gap-3 cursor-pointer transition-colors hover:border-accent focus:outline-none focus:border-accent`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            {selectedSwatch ? (
              <span
                aria-hidden="true"
                style={selectedSwatch}
                className="w-5 h-5 rounded-full border border-text/25 shadow-xs shrink-0"
              />
            ) : (
              <span
                aria-hidden="true"
                className="w-5 h-5 rounded-full border border-dashed border-muted/70 shrink-0"
              />
            )}
            <span className={`truncate ${selected ? 'text-text font-medium' : 'text-muted'}`}>
              {selected ? selected.label : placeholder}
            </span>
          </span>
          <svg
            className={`w-4 h-4 text-muted shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {open && (
          <div className="absolute z-40 mt-1.5 w-full rounded-xl border border-line bg-surface shadow-xl overflow-hidden">
            <div className="p-2 border-b border-line bg-bg">
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode/nama warna (mis: 29, Navy, Sage)..."
                className="w-full px-3 py-1.5 rounded-lg border border-line bg-surface text-xs text-text placeholder:text-muted focus:outline-none focus:border-accent"
              />
            </div>

            <div role="listbox" className="max-h-64 overflow-y-auto p-1.5 space-y-0.5">
              {filteredOptions.length > 0 ? (
                filteredOptions.map((opt) => {
                  const isSelected = opt.value === value;
                  const swatch = getColorSwatchStyle(opt.label);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                        setSearch('');
                      }}
                      className={`w-full px-3 py-2 rounded-lg text-sm flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-accent/15 text-text font-semibold'
                          : 'text-text hover:bg-bg'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          aria-hidden="true"
                          style={swatch || undefined}
                          className="w-5 h-5 rounded-full border border-text/25 shadow-xs shrink-0"
                        />
                        <span className="truncate">{opt.label}</span>
                      </span>
                      {isSelected && <span className="text-accent font-bold text-xs">✓</span>}
                    </button>
                  );
                })
              ) : (
                <p className="px-3 py-4 text-center text-xs text-muted">
                  Warna tidak ditemukan. Pilih &ldquo;Custom (Sesuai Desain)&rdquo; untuk warna khusus.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {showCatalogLinks && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="font-mono text-xs text-muted">Katalog warna (PDF):</span>
          {COLOR_CATALOG_LINKS.map((cat) => (
            <a
              key={cat.slug}
              href={`/api/public/color-catalogs/${cat.slug}`}
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-0.5 rounded-full border border-line bg-surface font-mono text-xs text-text hover:border-accent hover:text-accent transition-colors"
            >
              {cat.label} ↗
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
