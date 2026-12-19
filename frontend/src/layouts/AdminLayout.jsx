import React, { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { apiFetch, clearAdminSession, getAdminUser } from '../lib/api';

const PAGE_TITLES = {
  '/admin': 'Dashboard & Analitik',
  '/admin/pesanan': 'Manajemen Pesanan',
  '/admin/chatbot': 'Riwayat Chatbot',
  '/admin/produk': 'Master Produk',
  '/admin/bahan': 'Master Bahan',
  '/admin/warna': 'Master Warna',
  '/admin/ukuran': 'Master Ukuran',
  '/admin/laporan': 'Laporan',
  '/admin/pengaturan': 'Pengaturan Situs',
};

export default function AdminLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [badges, setBadges] = useState({ draft_orders: 0, unread_messages: 0 });
  const location = useLocation();
  const navigate = useNavigate();
  const user = getAdminUser();
  const displayName = user?.name || 'Admin 99 Cloth';
  const displayEmail = user?.email || '';
  const initials = displayName
    .split(' ')
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');

  const pageTitle =
    PAGE_TITLES[location.pathname] ||
    (location.pathname.startsWith('/admin/pesanan/') ? 'Detail Pesanan' : 'Admin');

  const fetchBadges = useCallback(() => {
    apiFetch('/api/admin/badges')
      .then((res) => {
        setBadges({
          draft_orders: Number(res?.draft_orders || 0),
          unread_messages: Number(res?.unread_messages || 0),
        });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchBadges();
    const interval = setInterval(fetchBadges, 60000);
    return () => clearInterval(interval);
  }, [fetchBadges]);

  const handleLogout = async () => {
    try {
      await apiFetch('/api/logout', { method: 'POST' });
    } catch {
      // tetap bersihkan sesi lokal
    }
    clearAdminSession();
    navigate('/admin/login', { replace: true });
  };

  const navClass = ({ isActive }) =>
    `btn flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl text-sm font-medium ${
      isActive
        ? 'bg-accent text-accent-ink font-semibold shadow-sm'
        : 'text-surface/80 hover:bg-surface/10 hover:text-surface'
    }`;

  const sidebarContent = (
    <>
      <div className="h-16 px-6 flex items-center justify-between border-b border-surface/15">
        <Link to="/admin" className="flex items-baseline gap-2" onClick={() => setSidebarOpen(false)}>
          <span className="font-display text-2xl tracking-wider text-surface">99 CLOTH</span>
          <span className="font-mono text-xs uppercase tracking-widest text-accent font-bold">
            Admin
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Tutup menu admin"
          className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center text-surface/75 hover:text-surface"
        >
          ✕
        </button>
      </div>

      <nav aria-label="Navigasi admin" className="p-4 space-y-1 flex-1 overflow-y-auto">
        <NavLink to="/admin" end className={navClass} onClick={() => setSidebarOpen(false)}>
          <span>Dashboard</span>
        </NavLink>
        <NavLink to="/admin/pesanan" className={navClass} onClick={() => setSidebarOpen(false)}>
          <span>Pesanan</span>
          {badges.draft_orders > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-surface text-accent font-mono text-xs font-bold">
              {badges.draft_orders}
            </span>
          )}
        </NavLink>
        <NavLink to="/admin/chatbot" className={navClass} onClick={() => setSidebarOpen(false)}>
          <span>Chatbot</span>
        </NavLink>

        <div className="pt-4 pb-1 px-3">
          <p className="font-mono text-xs uppercase tracking-widest text-surface/55">Master Data</p>
        </div>
        <NavLink to="/admin/produk" className={navClass} onClick={() => setSidebarOpen(false)}>
          <span>Produk</span>
        </NavLink>
        <NavLink to="/admin/bahan" className={navClass} onClick={() => setSidebarOpen(false)}>
          <span>Bahan</span>
        </NavLink>
        <NavLink to="/admin/warna" className={navClass} onClick={() => setSidebarOpen(false)}>
          <span>Warna</span>
        </NavLink>
        <NavLink to="/admin/ukuran" className={navClass} onClick={() => setSidebarOpen(false)}>
          <span>Ukuran</span>
        </NavLink>

        <div className="pt-4 pb-1 px-3">
          <p className="font-mono text-xs uppercase tracking-widest text-surface/55">Lainnya</p>
        </div>
        <NavLink to="/admin/laporan" className={navClass} onClick={() => setSidebarOpen(false)}>
          <span>Laporan</span>
        </NavLink>
        <NavLink to="/admin/pengaturan" className={navClass} onClick={() => setSidebarOpen(false)}>
          <span>Pengaturan Situs</span>
        </NavLink>
      </nav>

      <div className="p-4 border-t border-surface/15 space-y-3">
        <div className="rounded-xl border border-surface/15 bg-surface/10 p-3 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-accent text-accent-ink flex items-center justify-center text-xs font-bold shrink-0">
            {initials || 'A'}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-surface truncate">{displayName}</p>
            {displayEmail && <p className="text-xs text-surface/70 truncate">{displayEmail}</p>}
          </div>
        </div>
        <Link
          to="/"
          className="btn block px-4 py-2 rounded-xl font-mono text-xs uppercase tracking-wider text-surface/80 hover:text-surface hover:bg-surface/10"
        >
          ← Situs Publik
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="btn w-full text-center px-4 py-2 rounded-full border border-surface/30 text-surface hover:bg-accent hover:border-accent hover:text-accent-ink text-sm font-semibold uppercase tracking-wider"
        >
          Keluar
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-bg text-text overflow-x-clip">
      {/* Sidebar Desktop (Fixed setinggi layar) */}
      <aside className="hidden md:flex md:fixed md:inset-y-0 md:left-0 w-64 brand-navy-panel text-surface border-r border-surface/15 flex-col z-30 shadow-lg">
        {sidebarContent}
      </aside>

      {/* Sidebar Mobile Lipat */}
      {sidebarOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-text/60 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 brand-navy-panel text-surface border-r border-surface/15 flex flex-col h-full">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 md:pl-64">
        <div className="brand-accent-bar h-1 w-full sticky top-0 z-30" aria-hidden="true" />
        <header className="h-16 bg-surface/90 backdrop-blur-md border-b border-line px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-1 z-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu admin"
              className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full border border-line text-text hover:border-accent"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <h1 className="font-display text-2xl sm:text-3xl tracking-wide text-text uppercase">
              {pageTitle}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-accent text-accent-ink flex items-center justify-center text-xs font-bold">
              {initials || 'A'}
            </div>
            <span className="hidden sm:inline text-sm font-medium text-text">{displayName}</span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
