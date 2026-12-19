import React, { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import ChatWidget from '../components/ChatWidget';
import { apiFetch } from '../lib/api';

const STRIP_KEY = '99cloth_hide_top_strip_v1';

function readStripHidden() {
  try {
    return localStorage.getItem(STRIP_KEY) === '1';
  } catch {
    return false;
  }
}

function stripDummy(val) {
  if (!val) return '';
  return String(val).replace(/^\s*\[DUMMY\]\s*/i, '').trim();
}

export default function PublicLayout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [settings, setSettings] = useState({});
  const [stripHidden, setStripHidden] = useState(() => readStripHidden());

  const dismissStrip = () => {
    setStripHidden(true);
    try {
      localStorage.setItem(STRIP_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    let active = true;
    apiFetch('/api/public/catalog')
      .then((res) => {
        if (active) setSettings(res.site_settings || {});
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const address = stripDummy(settings.address);
  const hours = stripDummy(settings.opening_hours || settings.hours);
  const whatsapp = stripDummy(settings.whatsapp);
  const email = stripDummy(settings.email);

  const navClass = ({ isActive }) =>
    `nav-glass-link font-mono text-xs lg:text-sm uppercase tracking-wider focus-visible:outline-2 focus-visible:outline-accent ${
      isActive ? 'nav-glass-active font-bold' : 'text-surface/85 hover:text-surface'
    }`;

  const mobileNavClass = ({ isActive }) =>
    `nav-glass-link w-full min-h-[44px] font-mono text-sm uppercase tracking-wider focus-visible:outline-2 focus-visible:outline-accent ${
      isActive ? 'nav-glass-active font-bold' : 'text-surface/85 hover:text-surface'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text overflow-x-clip">
      {!stripHidden && (
        <div className="bg-paper border-b border-line px-4 py-1.5 text-center relative">
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-3 pr-8">
            <p className="font-mono text-xs uppercase tracking-wider text-text">
              Harga dikonfirmasi admin ·{' '}
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('chatbot:open'))}
                className="text-accent font-semibold underline-offset-2 hover:underline cursor-pointer"
              >
                Tanya chatbot
              </button>
            </p>
          </div>
          <button
            type="button"
            onClick={dismissStrip}
            aria-label="Tutup informasi"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-text text-xs px-2 py-1"
          >
            ✕
          </button>
        </div>
      )}
      <header className="sticky top-0 z-40 brand-navy-panel text-surface border-b border-surface/15 shadow-md">
        <div className="brand-accent-bar h-1 w-full" aria-hidden="true" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-baseline gap-2 shrink-0 focus-visible:outline-2 focus-visible:outline-accent"
          >
            <span className="font-display text-3xl tracking-wider text-surface leading-none">
              99 CLOTH
            </span>
            <span className="font-mono text-xs uppercase tracking-widest text-accent font-bold">
              SURABAYA
            </span>
          </Link>

          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-2">
            <NavLink to="/" end className={navClass}>
              Beranda
            </NavLink>
            <NavLink to="/katalog" className={navClass}>
              Katalog
            </NavLink>
            <NavLink to="/lacak" className={navClass}>
              Lacak Pesanan
            </NavLink>
            <NavLink to="/cara-pesan" className={navClass}>
              Cara Pesan
            </NavLink>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <Link
              to="/pesan"
              className="btn btn-primary inline-flex items-center justify-center min-h-[42px] px-5 py-2 rounded-full text-sm font-semibold uppercase tracking-wider"
            >
              Ajukan Pesanan
            </Link>
          </div>

          <div className="md:hidden flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full border border-surface/25 text-surface hover:border-accent"
              aria-label="Buka menu navigasi"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                {mobileOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-surface/15 brand-navy-panel px-4 py-4 space-y-2">
            <NavLink
              to="/"
              end
              className={mobileNavClass}
              onClick={() => setMobileOpen(false)}
            >
              Beranda
            </NavLink>
            <NavLink
              to="/katalog"
              className={mobileNavClass}
              onClick={() => setMobileOpen(false)}
            >
              Katalog
            </NavLink>
            <NavLink
              to="/lacak"
              className={mobileNavClass}
              onClick={() => setMobileOpen(false)}
            >
              Lacak Pesanan
            </NavLink>
            <NavLink
              to="/cara-pesan"
              className={mobileNavClass}
              onClick={() => setMobileOpen(false)}
            >
              Cara Pesan
            </NavLink>
            <Link
              to="/pesan"
              onClick={() => setMobileOpen(false)}
              className="btn btn-primary mt-2 flex items-center justify-center min-h-[44px] w-full rounded-full text-sm font-semibold uppercase tracking-wider"
            >
              Ajukan Pesanan
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="brand-navy-panel text-surface border-t border-surface/15 pt-14 pb-6 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10 pb-10 border-b border-surface/15">
            <div>
              <h3 className="font-mono text-xs uppercase tracking-widest text-accent font-bold mb-4">
                Cabang Surabaya
              </h3>
              <ul className="space-y-2 text-sm sm:text-base text-surface/80">
                <li className="font-semibold text-surface">99 Cloth — Konveksi Custom Surabaya</li>
                {address && <li>{address}</li>}
                {hours && <li>Jam Operasional: {hours}</li>}
                {whatsapp && <li>WhatsApp: {whatsapp}</li>}
                {email && <li>Email: {email}</li>}
              </ul>
            </div>

            <div>
              <h3 className="font-mono text-xs uppercase tracking-widest text-accent font-bold mb-4">
                Navigasi
              </h3>
              <ul className="space-y-2 text-sm sm:text-base text-surface/80">
                <li>
                  <Link to="/katalog" className="hover:text-accent transition-colors">
                    Katalog Produk
                  </Link>
                </li>
                <li>
                  <Link to="/pesan" className="hover:text-accent transition-colors">
                    Ajukan Pesanan
                  </Link>
                </li>
                <li>
                  <Link to="/lacak" className="hover:text-accent transition-colors">
                    Lacak Pesanan
                  </Link>
                </li>
                <li>
                  <Link to="/kontak" className="hover:text-accent transition-colors">
                    Hubungi Kami
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8 select-none text-center">
            <p className="font-display text-[20vw] sm:text-[140px] lg:text-[180px] leading-none tracking-wider text-surface opacity-10">
              99 CLOTH
            </p>
            <p className="font-mono text-xs uppercase tracking-wider text-surface/70 -mt-2 sm:-mt-4">
              © {new Date().getFullYear()} 99 Cloth Surabaya. Konveksi custom sesuai pesanan.
            </p>
          </div>
        </div>
      </footer>

      <ChatWidget whatsapp={whatsapp} />
    </div>
  );
}
