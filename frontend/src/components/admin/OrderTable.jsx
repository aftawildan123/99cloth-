import React from 'react';
import { Link } from 'react-router-dom';
import { formatDate, formatRupiah } from '../../lib/format';

const DARK_BADGES = {
  draft: { label: 'Menunggu Konfirmasi', cls: 'bg-warning/20 text-warning border-warning/40' },
  konsultasi: { label: 'Konsultasi', cls: 'bg-info/20 text-info border-info/40' },
  menunggu_dp: { label: 'Menunggu DP', cls: 'bg-warning/20 text-warning border-warning/40' },
  desain: { label: 'Proses Desain', cls: 'bg-info/20 text-info border-info/40' },
  validasi_desain: { label: 'Validasi Desain', cls: 'bg-accent/20 text-accent border-accent/40' },
  produksi: { label: 'Produksi', cls: 'bg-accent text-accent-ink border-accent' },
  menunggu_pelunasan: { label: 'Menunggu Pelunasan', cls: 'bg-warning/20 text-warning border-warning/40' },
  selesai: { label: 'Selesai', cls: 'bg-success/20 text-success border-success/40' },
  dibatalkan: { label: 'Dibatalkan', cls: 'bg-danger/20 text-danger border-danger/40' },
};

export function getDarkStatusBadge(status, fallbackLabel) {
  return (
    DARK_BADGES[status] || {
      label: fallbackLabel || status || '—',
      cls: 'bg-bg text-muted border-line',
    }
  );
}

export default function OrderTable({ orders = [] }) {
  if (!orders.length) {
    return (
      <div className="rounded-xl border border-line bg-surface p-8 text-center font-mono text-sm uppercase tracking-wider text-muted">
        Belum ada data pesanan.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-line bg-surface overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-bg border-b border-line font-mono text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3">Kode</th>
              <th className="px-4 py-3">Pelanggan &amp; WhatsApp</th>
              <th className="px-4 py-3">Jumlah Item</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Tenggat</th>
              <th className="px-4 py-3">Sumber</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {orders.map((order) => {
              const badge = getDarkStatusBadge(order.status, order.status_label);
              const itemCount = (order.items || []).length;
              const totalPcs = (order.items || []).reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);

              return (
                <tr key={order.id} className="hover:bg-bg/60 transition-colors">
                  <td className="px-4 py-3.5 font-mono text-sm font-bold text-text whitespace-nowrap">
                    {order.order_code || `#${order.id}`}
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-text">{order.customer_name}</p>
                    <p className="text-xs text-muted mt-0.5">{order.customer_contact || '—'}</p>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-sm text-text whitespace-nowrap">
                    {itemCount} item · {totalPcs} pcs
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold border ${badge.cls}`}>
                      {order.status_label || badge.label}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-muted whitespace-nowrap">
                    {formatDate(order.deadline)}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs uppercase text-muted whitespace-nowrap">
                    {order.source}
                  </td>
                  <td className="px-4 py-3.5 font-medium text-text whitespace-nowrap">
                    {formatRupiah(order.total_payment)}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <Link
                      to={`/admin/pesanan/${order.id}`}
                      className="font-mono text-xs uppercase tracking-wider text-muted hover:text-accent font-semibold"
                    >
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
  );
}
