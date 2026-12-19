import React, { useEffect, useState } from 'react';
import StatsCard from '../../components/admin/StatsCard';
import { apiFetch, getAdminToken } from '../../lib/api';
import { formatRupiah } from '../../lib/format';

export default function Report() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/api/reports/summary')
      .then((res) => setData(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleExportCsv = async () => {
    const token = getAdminToken();
    const res = await fetch('/api/reports/export', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'laporan-pesanan-99cloth.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="py-12 text-center font-mono text-xs uppercase tracking-widest text-muted">
        Memuat laporan...
      </div>
    );
  }

  const totals = data?.totals || {};

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleExportCsv}
          className="btn btn-primary min-h-[44px] px-5 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
        >
          Export CSV
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard label="Total Pesanan" value={totals.total_orders ?? 0} />
        <StatsCard label="Total Kuantitas" value={`${totals.total_quantity ?? 0} pcs`} accent="text-accent" />
        <StatsCard label="Total Pendapatan" value={formatRupiah(totals.total_revenue ?? 0)} />
        <StatsCard label="Total DP Masuk" value={formatRupiah(totals.total_down_payment ?? 0)} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-line bg-surface p-6">
          <h2 className="font-display text-2xl uppercase tracking-wide text-text mb-4">
            Ringkasan per Produk
          </h2>
          <div className="space-y-2.5">
            {(data?.by_product || []).map((row) => (
              <div
                key={row.product_code}
                className="flex items-center justify-between text-sm border-b border-line pb-2.5 last:border-0"
              >
                <div>
                  <p className="font-semibold text-text">{row.product_name}</p>
                  <p className="font-mono text-xs text-muted">
                    {row.orders_count} pesanan • {row.total_quantity} pcs
                  </p>
                </div>
                <p className="font-semibold text-text">{formatRupiah(row.total_revenue)}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-line bg-surface p-6">
          <h2 className="font-display text-2xl uppercase tracking-wide text-text mb-4">
            Ringkasan per Status
          </h2>
          <div className="space-y-2.5">
            {(data?.by_status || []).map((row) => (
              <div
                key={row.status}
                className="flex items-center justify-between text-sm border-b border-line pb-2.5 last:border-0"
              >
                <span className="font-medium text-text">{row.status_label}</span>
                <span className="font-mono font-bold text-accent">{row.orders_count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
