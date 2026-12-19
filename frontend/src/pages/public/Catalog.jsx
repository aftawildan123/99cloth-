import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductGrid from '../../components/ProductGrid';
import { apiFetch } from '../../lib/api';

function stripDummy(val) {
  if (!val) return '';
  return String(val).replace(/^\s*\[DUMMY\]\s*/i, '').trim();
}

export default function Catalog() {
  const [products, setProducts] = useState([]);
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('Semua');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim().toLowerCase());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadCatalog = useCallback(() => {
    setLoading(true);
    setError('');
    apiFetch('/api/public/catalog')
      .then((res) => {
        setProducts((res.products || []).filter((p) => p.is_active !== false));
        setSettings(res.site_settings || {});
      })
      .catch(() => {
        setError('Katalog gagal dimuat');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.category).filter(Boolean)));
    return ['Semua', ...unique];
  }, [products]);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (category !== 'Semua' && p.category !== category) return false;
      if (debouncedSearch) {
        const hay = `${p.name || ''} ${p.category || ''} ${p.code || ''}`.toLowerCase();
        if (!hay.includes(debouncedSearch)) return false;
      }
      return true;
    });
  }, [products, category, debouncedSearch]);

  const whatsappDigits = stripDummy(settings.whatsapp).replace(/[^0-9]/g, '');

  const handleResetFilters = () => {
    setCategory('Semua');
    setSearchInput('');
    setDebouncedSearch('');
  };

  return (
    <div className="bg-bg text-text py-12 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-accent">
            99 CLOTH SURABAYA
          </p>
          <h1 className="mt-2 font-display text-5xl sm:text-7xl uppercase tracking-wide text-text leading-none">
            Katalog Produk
          </h1>
          <p className="mt-3 text-sm text-muted max-w-xl">
            Semua produk diproduksi secara custom sesuai pesanan. Harga dikonfirmasi admin setelah konsultasi.
          </p>
        </div>

        {/* Filter Kategori + Pencarian */}
        <div className="mt-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`btn min-h-[40px] px-4 rounded-full font-mono text-xs uppercase tracking-wider ${
                  category === cat ? 'btn-primary font-bold' : 'btn-ghost bg-surface'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <input
              type="search"
              aria-label="Cari produk berdasarkan nama atau kategori"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari produk atau kategori..."
              className="w-full sm:w-64 min-h-[44px] rounded-full border border-line bg-surface px-4 text-sm text-text placeholder:text-muted focus:outline-none focus:border-accent"
            />
          </div>
        </div>

        {!loading && !error && (
          <p className="mt-4 font-mono text-xs uppercase tracking-widest text-muted">
            Menampilkan {filtered.length} produk
          </p>
        )}

        <div className="mt-8">
          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
                <div key={idx} className="space-y-3 animate-pulse">
                  <div className="aspect-[4/5] w-full bg-surface border border-line" />
                  <div className="h-4 w-2/3 bg-surface rounded" />
                  <div className="h-3 w-1/2 bg-surface rounded" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div role="alert" className="rounded-xl border border-danger/40 bg-surface p-8 text-center space-y-4">
              <p className="text-sm text-danger font-medium">{error}</p>
              <button
                type="button"
                onClick={loadCatalog}
                className="btn btn-primary min-h-[44px] px-6 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                Coba lagi
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-xl border border-line bg-surface p-10 text-center space-y-4">
              <p className="font-display text-3xl uppercase text-text">Produk tidak ditemukan</p>
              <p className="text-sm text-muted">
                Coba ubah kata kunci pencarian atau pilih kategori lain.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="btn btn-primary min-h-[44px] px-6 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                Reset filter
              </button>
            </div>
          ) : (
            <ProductGrid products={filtered} />
          )}
        </div>

        {/* Blok bawah: Tidak menemukan yang kamu cari? */}
        <section className="mt-16 rounded-xl border border-line bg-surface p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-accent">
              KONSULTASI PRODUK CUSTOM
            </p>
            <h2 className="mt-1 font-display text-3xl uppercase tracking-wide text-text">
              Tidak menemukan yang kamu cari?
            </h2>
            <p className="mt-1 text-sm text-muted">
              Konsultasikan model khusus, bahan, atau estimasi produksi langsung dengan asisten chatbot atau admin Surabaya.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('chatbot:open'))}
              className="btn btn-primary min-h-[44px] px-6 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
            >
              Tanya Chatbot
            </button>
            {whatsappDigits ? (
              <a
                href={`https://wa.me/${whatsappDigits}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                Hubungi admin via WhatsApp
              </a>
            ) : (
              <Link
                to="/kontak"
                className="btn btn-ghost inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                Hubungi Admin
              </Link>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
