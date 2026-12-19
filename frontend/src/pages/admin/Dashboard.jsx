import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDarkStatusBadge } from '../../components/admin/OrderTable';
import { apiFetch } from '../../lib/api';
import { formatDate } from '../../lib/format';
import Analytics from './Analytics';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/admin/dashboard');
      setData(res);
    } catch (err) {
      setError(err?.message || 'Gagal memuat ringkasan dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const cards = data?.cards || {};
  const recentOrders = data?.recent_orders || [];

  return (
    <div className="space-y-8">
      {/* 4 Kartu Operasional Realtime */}
      {loading ? (
        <div className="py-8 text-center font-mono text-sm uppercase tracking-wider text-muted">
          Memuat ringkasan operasional...
        </div>
      ) : error ? (
        <div role="alert" className="rounded-xl border border-danger/40 bg-surface p-6 text-center space-y-3">
          <p className="text-sm text-danger">{error}</p>
          <button
            type="button"
            onClick={loadDashboard}
            className="btn btn-primary px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
          >
            Coba lagi
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-line bg-surface p-5">
              <p className="font-mono text-xs uppercase tracking-wider text-muted">Total Pesanan (Gabungan)</p>
              <p className="mt-2 font-display text-4xl text-text leading-none">
                {(cards.combined_total_orders ?? cards.total_orders ?? 0).toLocaleString('id-ID')}
              </p>
              <p className="mt-2 font-mono text-xs text-muted">
                {cards.all_system_orders ?? 0} pesanan baru · {cards.historis_orders ?? 0} historis
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5">
              <p className="font-mono text-xs uppercase tracking-wider text-muted">Pesanan Aktif</p>
              <p className="mt-2 font-display text-4xl text-accent leading-none">
                {cards.active_orders ?? 0}
              </p>
              <p className="mt-2 font-mono text-xs text-muted">
                {(cards.active_pcs ?? 0).toLocaleString('id-ID')} pcs dalam proses
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5">
              <p className="font-mono text-xs uppercase tracking-wider text-muted">Draf Menunggu</p>
              <p className="mt-2 font-display text-4xl text-warning leading-none">
                {cards.draft_orders ?? 0}
              </p>
              <p className="mt-2 font-mono text-xs text-muted">
                {cards.chatbot_drafts ?? 0} dari chatbot · perlu review
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5">
              <p className="font-mono text-xs uppercase tracking-wider text-muted">Selesai Bulan Ini</p>
              <p className="mt-2 font-display text-4xl text-success leading-none">
                {cards.completed_this_month ?? 0}
              </p>
              <p className="mt-2 font-mono text-xs text-muted">
                {cards.on_time_percent ?? 0}% tepat waktu
              </p>
            </div>
          </div>

          {/* Pesanan Terbaru */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl uppercase tracking-wide text-text">
                Pesanan Terbaru
              </h2>
              <Link
                to="/admin/pesanan"
                className="font-mono text-xs uppercase tracking-wider text-muted hover:text-accent font-semibold"
              >
                Lihat semua ↗
              </Link>
            </div>

            {recentOrders.length === 0 ? (
              <div className="rounded-xl border border-line bg-surface p-8 text-center font-mono text-sm uppercase tracking-wider text-muted">
                Belum ada pesanan baru.
              </div>
            ) : (
              <div className="rounded-xl border border-line bg-surface overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-bg border-b border-line font-mono text-xs uppercase tracking-wider text-muted">
                      <tr>
                        <th className="px-4 py-3">Kode</th>
                        <th className="px-4 py-3">Pelanggan</th>
                        <th className="px-4 py-3">Ringkasan Produk</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Tenggat</th>
                        <th className="px-4 py-3">Sumber</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {recentOrders.map((o) => {
                        const badge = getDarkStatusBadge(o.status, o.status_label);
                        return (
                          <tr key={o.id} className="hover:bg-bg/60">
                            <td className="px-4 py-3.5 font-mono text-sm font-bold text-text whitespace-nowrap">{o.order_code}</td>
                            <td className="px-4 py-3.5 font-medium text-text">{o.customer_name}</td>
                            <td className="px-4 py-3.5 text-sm text-muted">{o.product_summary}</td>
                            <td className="px-4 py-3.5">
                              <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold border ${badge.cls}`}>
                                {o.status_label || badge.label}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-sm text-muted whitespace-nowrap">{formatDate(o.deadline)}</td>
                            <td className="px-4 py-3.5 font-mono text-xs uppercase text-muted">{o.source}</td>
                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                              <Link to={`/admin/pesanan/${o.id}`} className="font-mono text-xs uppercase text-muted hover:text-accent font-semibold">
                                Detail ↗
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Satu Grafik Analitik Gabungan (Historis + Pesanan Terbaru Realtime) */}
      <div className="pt-6 border-t border-line">
        <Analytics />
      </div>
    </div>
  );
}
