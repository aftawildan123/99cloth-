import React, { useEffect } from 'react';
import { formatDate, formatRupiah } from '../lib/format';

/**
 * Printable Digital Receipt Modal for DP ("dp") and Paid-in-Full ("lunas") states.
 * Works for both Admin OrderDetail (uses order.down_payment / total_payment)
 * and Public Track (uses order.digital_receipt).
 */
export default function DigitalReceiptModal({ open, type = 'dp', order, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !order) return null;

  const isLunas = type === 'lunas';
  const dr = order.digital_receipt || null;

  const totalAmount =
    dr?.total_amount ?? (order.total_payment !== null && order.total_payment !== undefined ? Number(order.total_payment) : null);
  const dpAmount =
    dr?.dp_amount ?? (order.down_payment !== null && order.down_payment !== undefined ? Number(order.down_payment) : null);

  const remainingAmount = isLunas
    ? 0
    : dr?.remaining_amount !== undefined
      ? dr.remaining_amount
      : totalAmount !== null && dpAmount !== null
        ? Math.max(0, totalAmount - dpAmount)
        : null;

  const receiptNo = isLunas
    ? dr?.lunas_receipt_no || `INV-LUNAS-${order.order_code}`
    : dr?.dp_receipt_no || `INV-DP-${order.order_code}`;

  const receiptDate = isLunas
    ? dr?.paid_off_at || order.completion_date || order.updated_at || order.order_date
    : dr?.dp_paid_at || order.updated_at || order.order_date;

  const items = order.items || [];
  const totalQty = items.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
  const hasUnitPrices = items.some((it) => it.unit_price_estimate !== null && it.unit_price_estimate !== undefined && Number(it.unit_price_estimate) > 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isLunas ? 'Nota Digital Pelunasan' : 'Nota Digital DP'}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div
        className="fixed inset-0 bg-bg/80 backdrop-blur-xs no-print"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-2xl my-auto rounded-2xl border border-line bg-paper text-paper-ink shadow-2xl overflow-hidden digital-receipt-printable">
        {/* Top Action Bar (hidden when printing) */}
        <div className="no-print flex items-center justify-between gap-3 px-6 py-3.5 bg-bg text-text border-b border-line">
          <span className="font-mono text-xs uppercase tracking-widest text-muted">
            {isLunas ? 'Nota Digital Pelunasan' : 'Nota Digital Pembayaran DP'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="btn btn-primary min-h-[38px] px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider"
            >
              Cetak / Simpan PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup nota"
              className="btn btn-ghost min-h-[38px] min-w-[38px] px-3 py-1.5 rounded-full text-xs font-semibold"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Printable Receipt Body */}
        <div className="p-6 sm:p-8 space-y-6">
          {/* Header Brand & Receipt Type */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-paper-ink/15 pb-5">
            <div>
              <p className="font-display text-3xl sm:text-4xl tracking-wider text-paper-ink leading-none">
                99 CLOTH <span className="text-accent">SURABAYA</span>
              </p>
              <p className="font-mono text-xs uppercase tracking-widest text-paper-ink/70 mt-1">
                Konveksi Custom · Cabang Surabaya
              </p>
            </div>

            <div className="sm:text-right">
              <span
                className={`inline-block px-3.5 py-1 rounded-full font-mono text-xs font-bold uppercase tracking-widest ${
                  isLunas
                    ? 'bg-success/15 text-success border border-success/40'
                    : 'bg-accent/15 text-accent border border-accent/40'
                }`}
              >
                {isLunas ? 'NOTA LUNAS' : 'NOTA DP (UANG MUKA)'}
              </span>
              <p className="font-mono text-xs font-semibold text-paper-ink mt-2">
                {receiptNo}
              </p>
              <p className="text-xs text-paper-ink/70 mt-0.5">
                Tanggal Nota: {formatDate(receiptDate)}
              </p>
            </div>
          </div>

          {/* Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-paper-ink/[0.04] rounded-xl p-4 border border-paper-ink/10">
            <div className="space-y-1">
              <p className="font-mono text-xs uppercase tracking-wider text-paper-ink/60">
                Pemesan
              </p>
              <p className="font-semibold text-paper-ink">{order.customer_name}</p>
              {order.customer_whatsapp && (
                <p className="font-mono text-xs text-paper-ink/75">{order.customer_whatsapp}</p>
              )}
            </div>
            <div className="space-y-1 sm:text-right">
              <p className="font-mono text-xs uppercase tracking-wider text-paper-ink/60">
                Kode Pesanan
              </p>
              <p className="font-mono font-bold text-paper-ink">{order.order_code}</p>
              <p className="text-xs text-paper-ink/75">
                Order: {formatDate(order.order_date)} · Pengambilan:{' '}
                {order.deadline ? formatDate(order.deadline) : 'Sesuai konsultasi'}
                {order.pickup_time ? ` (${order.pickup_time} WIB)` : ''}
              </p>
            </div>
          </div>

          {/* Items Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b-2 border-paper-ink/15 font-mono text-xs uppercase tracking-wider text-paper-ink/70">
                  <th className="py-2.5 pr-3">Item &amp; Spesifikasi</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  {hasUnitPrices && (
                    <>
                      <th className="py-2.5 px-3 text-right">Harga Satuan</th>
                      <th className="py-2.5 pl-3 text-right">Subtotal</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-paper-ink/10">
                {items.map((item, idx) => {
                  const qty = Number(item.quantity) || 0;
                  const unitPrice = item.unit_price_estimate ? Number(item.unit_price_estimate) : null;
                  const subtotal = unitPrice ? qty * unitPrice : null;
                  return (
                    <tr key={item.id || idx}>
                      <td className="py-3 pr-3 align-top">
                        <p className="font-semibold text-paper-ink">
                          {item.product_name || item.product_code}
                          {item.variant ? ` · ${item.variant}` : ''}
                        </p>
                        <p className="text-xs text-paper-ink/70">
                          Bahan: {item.material_name || 'Sesuai konsultasi'} · Warna:{' '}
                          {item.color_name || '—'}
                        </p>
                        {item.size_mode === 'chart' && item.sizes && (
                          <p className="font-mono text-xs text-paper-ink/70 mt-0.5">
                            Ukuran:{' '}
                            {Object.entries(item.sizes)
                              .map(([k, v]) => `${k}(${v})`)
                              .join(', ')}
                          </p>
                        )}
                        {item.size_mode === 'custom' && item.custom_spec && (
                          <p className="font-mono text-xs text-paper-ink/70 mt-0.5">
                            Ukuran Custom: {item.custom_spec.width_cm} × {item.custom_spec.height_cm} cm
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-paper-ink align-top whitespace-nowrap">
                        {qty} pcs
                      </td>
                      {hasUnitPrices && (
                        <>
                          <td className="py-3 px-3 text-right font-mono text-xs text-paper-ink/80 align-top whitespace-nowrap">
                            {unitPrice ? formatRupiah(unitPrice) : '—'}
                          </td>
                          <td className="py-3 pl-3 text-right font-mono font-semibold text-paper-ink align-top whitespace-nowrap">
                            {subtotal ? formatRupiah(subtotal) : '—'}
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-paper-ink/20">
                  <td className="pt-3 pr-3 font-mono text-xs uppercase text-paper-ink/70">
                    Total Kuantitas
                  </td>
                  <td className="pt-3 px-3 text-right font-mono font-bold text-paper-ink">
                    {totalQty} pcs
                  </td>
                  {hasUnitPrices && <td colSpan={2} />}
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Payment Summary */}
          <div className="rounded-xl border-2 border-paper-ink/15 p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-paper-ink/75">Total Tagihan</span>
              <span className="font-mono font-semibold text-paper-ink">
                {totalAmount !== null ? formatRupiah(totalAmount) : 'Sesuai kesepakatan admin'}
              </span>
            </div>

            <div className="flex items-center justify-between text-sm">
              <span className="text-paper-ink/75">DP (Uang Muka) Masuk</span>
              <span className="font-mono font-semibold text-paper-ink">
                {dpAmount !== null ? formatRupiah(dpAmount) : '—'}
              </span>
            </div>

            {isLunas && totalAmount !== null && dpAmount !== null && totalAmount > dpAmount && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-paper-ink/75">Pembayaran Pelunasan</span>
                <span className="font-mono font-semibold text-paper-ink">
                  {formatRupiah(totalAmount - dpAmount)}
                </span>
              </div>
            )}

            <div className="pt-3 border-t border-paper-ink/15 flex items-center justify-between">
              <span className="font-semibold text-paper-ink">
                {isLunas ? 'Status Pembayaran' : 'Sisa Pembayaran'}
              </span>
              {isLunas ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success/15 border border-success/40 font-mono text-xs font-bold uppercase tracking-widest text-success">
                  ✓ LUNAS ({formatRupiah(0)})
                </span>
              ) : (
                <span className="font-mono text-base font-bold text-accent">
                  {remainingAmount !== null ? formatRupiah(remainingAmount) : 'Menunggu pelunasan'}
                </span>
              )}
            </div>
          </div>

          {/* Footer Note */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-paper-ink/10 text-xs text-paper-ink/65">
            <p>
              Nota digital ini sah dan diterbitkan otomatis oleh sistem 99 Cloth Surabaya.
            </p>
            <p className="font-mono uppercase tracking-wider shrink-0">
              Status: {order.status_label || order.status}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
