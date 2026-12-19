import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import DigitalReceiptModal from '../../components/DigitalReceiptModal';
import { apiFetch } from '../../lib/api';
import { formatDate, getStatusBadge } from '../../lib/format';

const TRACK_STAGES = [
  { key: 'draft', label: 'Konfirmasi' },
  { key: 'konsultasi', label: 'Konsultasi' },
  { key: 'menunggu_dp', label: 'Menunggu DP' },
  { key: 'desain', label: 'Desain' },
  { key: 'validasi_desain', label: 'Validasi' },
  { key: 'produksi', label: 'Produksi' },
  { key: 'menunggu_pelunasan', label: 'Pelunasan' },
  { key: 'selesai', label: 'Selesai' },
];

export default function Track() {
  const { identifier: paramId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialCode = (paramId || searchParams.get('code') || '').trim().toUpperCase();
  const [query, setQuery] = useState(initialCode);
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [receiptModalType, setReceiptModalType] = useState(null);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);

  const fetchOrder = async (lookup) => {
    const clean = lookup.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError('');
    setOrder(null);
    try {
      const res = await apiFetch(`/api/public/track/${encodeURIComponent(clean)}`);
      setOrder(res.data || res);
    } catch {
      setError('Pesanan tidak ditemukan. Periksa kembali kode pesanan Anda.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      setQuery(initialCode);
      fetchOrder(initialCode);
    }
  }, [initialCode]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = query.trim().toUpperCase();
    if (!clean) return;
    setQuery(clean);
    navigate(`/lacak/${encodeURIComponent(clean)}`);
  };

  const badge = order ? getStatusBadge(order.status, order.status_label) : null;
  const activeStageIndex = order ? TRACK_STAGES.findIndex((s) => s.key === order.status) : -1;

  return (
    <div className="py-12 sm:py-16 bg-bg text-text">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-accent">
            TRANSPARANSI PRODUKSI
          </p>
          <h1 className="mt-2 font-display text-5xl sm:text-6xl uppercase tracking-wide text-text leading-none">
            Lacak Pesanan
          </h1>
          <p className="mt-2 text-sm text-muted">
            Masukkan kode pesanan Anda untuk melihat status produksi terbaru.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col sm:flex-row gap-3 max-w-2xl mx-auto">
          <label htmlFor="track-order-code" className="sr-only">
            Kode pesanan
          </label>
          <input
            id="track-order-code"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Contoh: ORD-2026-0055"
            className="flex-1 px-5 py-3 rounded-full border border-line bg-surface text-text placeholder:text-muted text-sm uppercase focus:outline-none focus:border-accent"
          />
          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary min-h-[44px] px-7 py-3 rounded-full text-xs font-semibold uppercase tracking-wider"
          >
            {loading ? 'Mencari...' : 'Lacak Pesanan'}
          </button>
        </form>

        {error && (
          <div role="alert" className="mt-6 max-w-2xl mx-auto rounded-xl border border-danger/40 bg-surface p-4 text-sm text-danger">
            {error}
          </div>
        )}

        {order && (
          <div className="mt-10 space-y-6">
            {/* Ringkasan */}
            <div className="rounded-xl border border-line bg-surface p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
                <div>
                  <p className="font-mono text-xs uppercase tracking-widest text-muted">
                    KODE PESANAN
                  </p>
                  <h2 className="font-display text-3xl text-text">{order.order_code}</h2>
                  <p className="text-sm text-muted mt-0.5">{order.customer_name}</p>
                </div>
                <span className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border ${badge.cls}`}>
                  {order.status_label || badge.label}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 text-sm">
                <div>
                  <p className="font-mono text-xs uppercase tracking-widest text-muted">Tanggal Pesan</p>
                  <p className="font-semibold text-text mt-0.5">{formatDate(order.order_date)}</p>
                </div>
                <div>
                  <p className="font-mono text-xs uppercase tracking-widest text-muted">Tanggal Pengambilan</p>
                  <p className="font-semibold text-text mt-0.5">
                    {order.deadline ? (
                      <>
                        {formatDate(order.deadline)}
                        {order.pickup_time ? ` (${order.pickup_time} WIB)` : ''}
                      </>
                    ) : (
                      'Ditentukan setelah konsultasi'
                    )}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-xs uppercase tracking-widest text-muted">Status Pembayaran</p>
                  <p className="font-semibold text-text mt-0.5">
                    {order.digital_receipt?.has_lunas_receipt
                      ? 'Lunas'
                      : order.digital_receipt?.has_dp_receipt
                        ? 'DP Diterima'
                        : 'Harga via konsultasi'}
                  </p>
                </div>
              </div>

              {/* Tombol Nota Digital DP / Lunas */}
              {(order.digital_receipt?.has_dp_receipt || order.digital_receipt?.has_lunas_receipt) && (
                <div className="mt-5 pt-4 border-t border-line flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs uppercase tracking-widest text-muted">
                      Nota Digital Pembayaran
                    </p>
                    <p className="text-xs text-muted mt-0.5">
                      Lihat atau cetak bukti pembayaran resmi pesanan Anda.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {order.digital_receipt?.has_dp_receipt && (
                      <button
                        type="button"
                        onClick={() => setReceiptModalType('dp')}
                        className="btn btn-ghost min-h-[42px] px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
                      >
                        Nota Digital DP
                      </button>
                    )}
                    {order.digital_receipt?.has_lunas_receipt && (
                      <button
                        type="button"
                        onClick={() => setReceiptModalType('lunas')}
                        className="btn btn-primary min-h-[42px] px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
                      >
                        Nota Digital Lunas
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Stepper 8 Tahap */}
            <div className="rounded-xl border border-line bg-surface p-6">
              <p className="font-mono text-xs uppercase tracking-widest text-muted mb-4">
                Tahapan Produksi (8 Tahap)
              </p>

              {order.status === 'dibatalkan' ? (
                <div className="rounded-xl border border-danger/40 bg-bg p-4 text-sm text-danger">
                  Pesanan ini berstatus <strong>Dibatalkan</strong>.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                  {TRACK_STAGES.map((st, idx) => {
                    const done = activeStageIndex >= idx;
                    const current = activeStageIndex === idx;
                    return (
                      <div
                        key={st.key}
                        className={`rounded-xl p-3 border text-center transition-colors ${
                          current
                            ? 'bg-accent text-accent-ink border-accent'
                            : done
                            ? 'bg-bg text-text border-accent/50'
                            : 'bg-bg text-muted border-line'
                        }`}
                      >
                        <span className="block font-mono text-xs opacity-75">
                          0{idx + 1}
                        </span>
                        <span className="mt-1 block text-xs font-semibold leading-tight">
                          {st.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Dokumentasi Proses & Hasil Produksi */}
            {order.production_photos?.length > 0 && (
              <div className="rounded-xl border border-line bg-surface p-6">
                <div className="mb-4">
                  <p className="font-mono text-xs uppercase tracking-widest text-accent">
                    UPDATE PRODUKSI
                  </p>
                  <h3 className="font-display text-2xl uppercase tracking-wide text-text mt-1">
                    Foto Proses &amp; Hasil Produksi
                  </h3>
                  <p className="text-xs text-muted mt-0.5">
                    Klik foto untuk melihat tampilan penuh.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {order.production_photos.map((photo) => (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => setLightboxPhoto(photo)}
                      className="group text-left rounded-xl border border-line bg-bg overflow-hidden hover:border-accent transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-surface">
                        <img
                          src={photo.url}
                          alt={photo.caption || 'Foto proses produksi'}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="p-3 space-y-1">
                        {photo.caption && (
                          <p className="text-xs font-semibold text-text line-clamp-2">
                            {photo.caption}
                          </p>
                        )}
                        <p className="font-mono text-xs text-muted">
                          {formatDate(photo.created_at)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Daftar Item */}
            {order.items?.length > 0 && (
              <div className="rounded-xl border border-line bg-surface p-6">
                <p className="font-mono text-xs uppercase tracking-widest text-muted mb-3">
                  Daftar Item
                </p>
                <div className="space-y-3">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-line bg-bg p-4 flex flex-wrap justify-between gap-2 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-text">
                          {item.product_name || item.product_code}
                        </p>
                        <p className="text-xs text-muted">
                          Bahan: {item.material_name || 'Sesuai konsultasi'} • Warna:{' '}
                          {item.color_name || '—'}
                        </p>
                        {item.sizes && (
                          <p className="text-xs text-muted mt-1">
                            Ukuran:{' '}
                            {Object.entries(item.sizes)
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(', ')}
                          </p>
                        )}
                      </div>
                      <p className="font-mono font-bold text-accent">{item.quantity} pcs</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Riwayat Status */}
            {order.status_histories?.length > 0 && (
              <div className="rounded-xl border border-line bg-surface p-6">
                <p className="font-mono text-xs uppercase tracking-widest text-muted mb-4">
                  Riwayat Status
                </p>
                <div className="space-y-4">
                  {order.status_histories.map((hist, idx) => (
                    <div key={idx} className="flex gap-3">
                      <div className="mt-1.5 w-2.5 h-2.5 rounded-full bg-accent shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-text">
                          {hist.status_label || hist.status}
                        </p>
                        <p className="font-mono text-xs text-muted mt-0.5">
                          {formatDate(hist.created_at)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal Nota Digital DP / Lunas */}
      <DigitalReceiptModal
        open={Boolean(receiptModalType)}
        type={receiptModalType || 'dp'}
        order={order}
        onClose={() => setReceiptModalType(null)}
      />

      {/* Lightbox Foto Produksi */}
      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau foto produksi"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-bg/85 backdrop-blur-xs"
            onClick={() => setLightboxPhoto(null)}
          />
          <div className="relative z-10 w-full max-w-3xl rounded-2xl border border-line bg-surface overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-line">
              <p className="text-xs font-semibold text-text truncate">
                {lightboxPhoto.caption || 'Dokumentasi Produksi'}
              </p>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                aria-label="Tutup pratinjau"
                className="btn btn-ghost min-h-[36px] min-w-[36px] px-2.5 py-1 rounded-full text-xs"
              >
                ✕
              </button>
            </div>
            <div className="bg-bg max-h-[75vh] overflow-auto flex items-center justify-center p-2">
              <img
                src={lightboxPhoto.url}
                alt={lightboxPhoto.caption || 'Foto produksi'}
                className="max-h-[70vh] w-auto object-contain rounded-lg"
              />
            </div>
            <div className="px-4 py-2.5 border-t border-line flex items-center justify-between text-xs text-muted font-mono">
              <span>Diunggah: {formatDate(lightboxPhoto.created_at)}</span>
              <a
                href={lightboxPhoto.url}
                target="_blank"
                rel="noreferrer"
                className="text-accent hover:underline"
              >
                Buka ukuran asli ↗
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
