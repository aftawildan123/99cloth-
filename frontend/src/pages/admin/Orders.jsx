import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import OrderForm from '../../components/admin/OrderForm';
import OrderTable from '../../components/admin/OrderTable';
import { apiFetch, getAdminToken } from '../../lib/api';

const STATUS_FILTERS = [
  { value: '', label: 'Semua Status' },
  { value: 'draft', label: 'Menunggu Konfirmasi' },
  { value: 'konsultasi', label: 'Konsultasi' },
  { value: 'menunggu_dp', label: 'Menunggu DP' },
  { value: 'desain', label: 'Desain' },
  { value: 'validasi_desain', label: 'Validasi Desain' },
  { value: 'produksi', label: 'Produksi' },
  { value: 'menunggu_pelunasan', label: 'Menunggu Pelunasan' },
  { value: 'selesai', label: 'Selesai' },
  { value: 'dibatalkan', label: 'Dibatalkan' },
];

const SOURCE_FILTERS = [
  { value: '', label: 'Semua Sumber' },
  { value: 'web', label: 'Web' },
  { value: 'manual', label: 'Manual' },
  { value: 'chatbot', label: 'Chatbot' },
];

const DATE_RANGE_FILTERS = [
  { value: 'all', label: 'Semua Tanggal' },
  { value: 'this_month', label: 'Bulan Ini' },
  { value: 'last_month', label: 'Bulan Lalu' },
  { value: 'last_7_days', label: '7 Hari Terakhir' },
];

function formatDateYmdHyphen(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function resolveDateRange(rangeKey) {
  const now = new Date();
  if (rangeKey === 'this_month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { date_from: formatDateYmdHyphen(start), date_to: formatDateYmdHyphen(end) };
  }
  if (rangeKey === 'last_month') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { date_from: formatDateYmdHyphen(start), date_to: formatDateYmdHyphen(end) };
  }
  if (rangeKey === 'last_7_days') {
    const start = new Date(now);
    start.setDate(now.getDate() - 6);
    return { date_from: formatDateYmdHyphen(start), date_to: formatDateYmdHyphen(now) };
  }
  return { date_from: '', date_to: '' };
}

export default function Orders() {
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('search') || '';
  const status = searchParams.get('status') || '';
  const product = searchParams.get('product') || '';
  const source = searchParams.get('source') || '';
  const dateRange = searchParams.get('date_range') || 'all';

  const [orders, setOrders] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [exporting, setExporting] = useState(false);

  const updateFilter = (key, val) => {
    const next = new URLSearchParams(searchParams);
    if (!val || (key === 'date_range' && val === 'all')) {
      next.delete(key);
    } else {
      next.set(key, val);
    }
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    apiFetch('/api/admin/products')
      .then((res) => setProducts(res.data || []))
      .catch(() => {});
  }, []);

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (status) params.set('status', status);
    if (product) params.set('product', product);
    if (source) params.set('source', source);
    const { date_from, date_to } = resolveDateRange(dateRange);
    if (date_from) params.set('date_from', date_from);
    if (date_to) params.set('date_to', date_to);
    return params.toString();
  }, [search, status, product, source, dateRange]);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch(`/api/orders?${queryString}`);
      setOrders(res.data || []);
      setTotalCount(res.meta?.total ?? (res.data || []).length);
    } catch (err) {
      setError(err?.message || 'Gagal memuat daftar pesanan.');
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [queryString]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (!showModal) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setShowModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showModal]);

  const handleExportCsv = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const token = getAdminToken();
      const res = await fetch(`/api/reports/export?${queryString}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Gagal mengekspor CSV.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pesanan-99cloth.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err?.message || 'Gagal mengekspor CSV.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <h2 className="font-display text-3xl uppercase tracking-wide text-text">Daftar Pesanan</h2>
          <span className="font-mono text-xs uppercase tracking-widest text-accent">
            {totalCount} total
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            className="btn btn-ghost min-h-[44px] px-5 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
          >
            {exporting ? 'Mengekspor...' : 'Ekspor CSV'}
          </button>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="btn btn-primary min-h-[44px] px-5 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
          >
            + Tambah Pesanan
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-xl border border-line bg-surface p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <input
          type="search"
          aria-label="Cari kode, nama, atau kontak"
          value={search}
          onChange={(e) => updateFilter('search', e.target.value)}
          placeholder="Cari kode / nama / kontak..."
          className="px-4 py-2 min-h-[42px] rounded-full border border-line bg-bg text-text placeholder:text-muted text-sm focus:outline-none focus:border-accent"
        />
        <select
          aria-label="Filter status"
          value={status}
          onChange={(e) => updateFilter('status', e.target.value)}
          className="px-4 py-2 min-h-[42px] rounded-full border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
        >
          {STATUS_FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter produk"
          value={product}
          onChange={(e) => updateFilter('product', e.target.value)}
          className="px-4 py-2 min-h-[42px] rounded-full border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
        >
          <option value="">Semua Produk</option>
          {products.map((p) => (
            <option key={p.code} value={p.code}>
              {p.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter rentang tanggal"
          value={dateRange}
          onChange={(e) => updateFilter('date_range', e.target.value)}
          className="px-4 py-2 min-h-[42px] rounded-full border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
        >
          {DATE_RANGE_FILTERS.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter sumber"
          value={source}
          onChange={(e) => updateFilter('source', e.target.value)}
          className="px-4 py-2 min-h-[42px] rounded-full border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
        >
          {SOURCE_FILTERS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tambah Pesanan Manual"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-bg/60 backdrop-blur-xs"
            onClick={() => setShowModal(false)}
          />
          <div className="relative z-10 w-full max-w-3xl rounded-xl border border-line bg-surface p-6 max-h-[90vh] overflow-y-auto shadow-2xl">
            <OrderForm
              onCancel={() => setShowModal(false)}
              onCreated={() => {
                setShowModal(false);
                loadOrders();
              }}
            />
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center font-mono text-xs uppercase tracking-widest text-muted">
          Memuat daftar pesanan...
        </div>
      ) : error ? (
        <div role="alert" className="rounded-xl border border-danger/40 bg-surface p-6 text-center space-y-3">
          <p className="text-sm text-danger">{error}</p>
          <button
            type="button"
            onClick={loadOrders}
            className="btn btn-primary min-h-[40px] px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
          >
            Coba lagi
          </button>
        </div>
      ) : (
        <OrderTable orders={orders} />
      )}
    </div>
  );
}
