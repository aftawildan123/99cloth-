import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getDarkStatusBadge } from '../../components/admin/OrderTable';
import DigitalReceiptModal from '../../components/DigitalReceiptModal';
import { apiFetch, apiUpload } from '../../lib/api';
import { formatDate, formatRupiah, toYmd } from '../../lib/format';

const STEPPER_STAGES = [
  { key: 'draft', label: 'Draft' },
  { key: 'konsultasi', label: 'Konsultasi' },
  { key: 'menunggu_dp', label: 'Menunggu DP' },
  { key: 'desain', label: 'Desain' },
  { key: 'validasi_desain', label: 'Validasi' },
  { key: 'produksi', label: 'Produksi' },
  { key: 'menunggu_pelunasan', label: 'Pelunasan' },
  { key: 'selesai', label: 'Selesai' },
];

const ALL_STATUSES = [
  'draft',
  'konsultasi',
  'menunggu_dp',
  'desain',
  'validasi_desain',
  'produksi',
  'menunggu_pelunasan',
  'selesai',
  'dibatalkan',
];

export default function OrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saveMsg, setSaveMsg] = useState('');
  const [activeTab, setActiveTab] = useState('rincian');

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [confirmDraftOpen, setConfirmDraftOpen] = useState(false);
  const [nextStatus, setNextStatus] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const [downPayment, setDownPayment] = useState('');
  const [totalPayment, setTotalPayment] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [itemPrices, setItemPrices] = useState({});

  const [scheduleDeadline, setScheduleDeadline] = useState('');
  const [schedulePickupTime, setSchedulePickupTime] = useState('');
  const [savingSchedule, setSavingSchedule] = useState(false);

  const [photoFiles, setPhotoFiles] = useState([]);
  const [photoCaption, setPhotoCaption] = useState('');
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [deletingPhotoId, setDeletingPhotoId] = useState(null);

  const [receiptModalType, setReceiptModalType] = useState(null);

  const [copiedType, setCopiedType] = useState('');

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch(`/api/orders/${id}`);
      const data = res.data || res;
      setOrder(data);
      setNextStatus(data.status);
      setDownPayment(data.down_payment ?? '');
      setTotalPayment(data.total_payment ?? '');
      setAdminNotes(data.admin_notes ?? '');
      setScheduleDeadline(data.deadline ? toYmd(data.deadline) : '');
      setSchedulePickupTime(data.pickup_time ?? '');
      const prices = {};
      (data.items || []).forEach((it) => {
        prices[it.id] = it.unit_price_estimate ?? '';
      });
      setItemPrices(prices);
    } catch (err) {
      setError(err?.message || 'Gagal memuat detail pesanan.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const copyToClipboard = async (text, type) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedType(type);
      setTimeout(() => setCopiedType(''), 2000);
    } catch {
      // ignore
    }
  };

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg('');
    setError('');
    try {
      await apiFetch(`/api/orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          note: note || null,
          down_payment: downPayment !== '' ? Number(downPayment) : null,
          total_payment: totalPayment !== '' ? Number(totalPayment) : null,
        }),
      });
      setNote('');
      setStatusModalOpen(false);
      setSaveMsg('Status pesanan berhasil diperbarui.');
      await loadOrder();
    } catch (err) {
      setError(err?.message || 'Gagal memperbarui status.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDraft = async () => {
    setSaving(true);
    setError('');
    setSaveMsg('');
    try {
      await apiFetch(`/api/orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'konsultasi',
          note: 'Draf pesanan dikonfirmasi admin ke tahap konsultasi.',
        }),
      });
      setConfirmDraftOpen(false);
      setSaveMsg('Draf berhasil dikonfirmasi ke tahap Konsultasi.');
      await loadOrder();
    } catch (err) {
      setError(err?.message || 'Gagal mengonfirmasi draf.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDetailsAndPrices = async (e) => {
    e.preventDefault();
    if (!order) return;
    setSaving(true);
    setError('');
    setSaveMsg('');

    try {
      await apiFetch(`/api/orders/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          customer_name: order.customer_name,
          customer_contact: order.customer_contact || null,
          pic_name: order.pic_name || null,
          order_date: toYmd(order.order_date),
          deadline: toYmd(order.deadline),
          pickup_time: order.pickup_time || null,
          completion_date: order.completion_date ? toYmd(order.completion_date) : null,
          status: order.status,
          down_payment: downPayment !== '' ? Number(downPayment) : null,
          total_payment: totalPayment !== '' ? Number(totalPayment) : null,
          order_summary: order.order_summary || null,
          admin_notes: adminNotes || null,
          items: (order.items || []).map((it) => ({
            product_code: it.product_code,
            material_code: it.material_code || null,
            variant: it.variant || null,
            color_name: it.color_name || null,
            quantity: it.quantity,
            size_mode: it.size_mode,
            sizes: it.size_mode === 'chart' ? it.sizes : null,
            custom_spec: it.size_mode === 'custom' ? it.custom_spec : null,
            notes: it.notes || null,
            unit_price_estimate:
              itemPrices[it.id] !== '' && itemPrices[it.id] !== null && itemPrices[it.id] !== undefined
                ? Number(itemPrices[it.id])
                : null,
          })),
        }),
      });
      setSaveMsg('Rincian pembayaran, harga item, dan catatan admin tersimpan.');
      await loadOrder();
    } catch (err) {
      setError(err?.message || 'Gagal menyimpan perubahan pesanan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSchedule = async () => {
    if (!scheduleDeadline) {
      setError('Pilih tanggal pengambilan terlebih dahulu.');
      return;
    }
    setSavingSchedule(true);
    setError('');
    setSaveMsg('');
    try {
      await apiFetch(`/api/orders/${id}/schedule`, {
        method: 'PATCH',
        body: JSON.stringify({
          deadline: scheduleDeadline,
          pickup_time: schedulePickupTime.trim() || null,
        }),
      });
      setSaveMsg('Tanggal pengambilan berhasil diperbarui.');
      await loadOrder();
    } catch (err) {
      setError(err?.message || 'Gagal menyimpan tanggal pengambilan.');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleUploadProductionPhotos = async () => {
    if (!photoFiles.length) {
      setError('Pilih minimal 1 foto produksi untuk diunggah.');
      return;
    }
    setUploadingPhotos(true);
    setError('');
    setSaveMsg('');
    try {
      const fd = new FormData();
      photoFiles.forEach((file) => fd.append('photos[]', file));
      if (photoCaption.trim()) {
        fd.append('caption', photoCaption.trim());
      }
      if (order?.status) {
        fd.append('stage', order.status);
      }
      await apiUpload(`/api/orders/${id}/production-photos`, fd);
      setPhotoFiles([]);
      setPhotoCaption('');
      const inputEl = document.getElementById('od-prod-photos');
      if (inputEl) inputEl.value = '';
      setSaveMsg('Foto dokumentasi produksi berhasil diunggah dan tampil di pelacakan pelanggan.');
      await loadOrder();
    } catch (err) {
      setError(err?.message || 'Gagal mengunggah foto produksi.');
    } finally {
      setUploadingPhotos(false);
    }
  };

  const handleDeleteProductionPhoto = async (photoId) => {
    setDeletingPhotoId(photoId);
    setError('');
    setSaveMsg('');
    try {
      await apiFetch(`/api/orders/${id}/production-photos/${photoId}`, {
        method: 'DELETE',
      });
      setSaveMsg('Foto produksi berhasil dihapus.');
      await loadOrder();
    } catch (err) {
      setError(err?.message || 'Gagal menghapus foto produksi.');
    } finally {
      setDeletingPhotoId(null);
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center font-mono text-xs uppercase tracking-widest text-muted">
        Memuat detail pesanan...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="space-y-3">
        <p className="text-danger text-sm">{error || 'Pesanan tidak ditemukan.'}</p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={loadOrder}
            className="btn btn-primary px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
          >
            Coba lagi
          </button>
          <Link to="/admin/pesanan" className="btn btn-ghost px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider">
            ← Daftar Pesanan
          </Link>
        </div>
      </div>
    );
  }

  const badge = getDarkStatusBadge(order.status, order.status_label);
  const totalQty = (order.items || []).reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
  const currentStageIndex = STEPPER_STAGES.findIndex((s) => s.key === order.status);
  const remainingPayment =
    totalPayment !== ''
      ? Math.max(0, Number(totalPayment) - (downPayment !== '' ? Number(downPayment) : 0))
      : null;
  const trackUrl = `${window.location.origin}/lacak/${order.order_code}`;

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link to="/admin/pesanan" className="font-mono text-xs uppercase tracking-wider text-muted hover:text-accent">
            ← Kembali ke Daftar Pesanan
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-3xl sm:text-4xl text-text">{order.order_code}</h2>
            <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${badge.cls}`}>
              {order.status_label || badge.label}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {order.status === 'draft' && (
            <button
              type="button"
              onClick={() => setConfirmDraftOpen(true)}
              className="btn btn-primary min-h-[44px] px-5 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
            >
              Konfirmasi Draf
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setNextStatus(order.status);
              setStatusModalOpen(true);
            }}
            className="btn btn-ghost min-h-[44px] px-5 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
          >
            Ubah Status
          </button>
        </div>
      </div>

      {/* Banner Draf Chatbot */}
      {order.source === 'chatbot' && order.status === 'draft' && (
        <div className="rounded-xl border border-accent bg-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-text">
            Pesanan ini masuk dari Chatbot. Periksa rincian item dan ukuran sebelum konfirmasi.
          </p>
          <button
            type="button"
            onClick={() => setConfirmDraftOpen(true)}
            className="btn btn-primary min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider shrink-0"
          >
            Konfirmasi Draf
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-danger/40 bg-surface p-3.5 text-xs text-danger">
          {error}
        </div>
      )}
      {saveMsg && (
        <div className="rounded-xl border border-success/40 bg-surface p-3.5 text-xs text-success">
          {saveMsg}
        </div>
      )}

      {/* Stepper 8 Tahap */}
      <div className="rounded-xl border border-line bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-xs uppercase tracking-widest text-muted">
            Tahapan Produksi (8 Tahap)
          </p>
          {order.status !== 'selesai' && order.status !== 'dibatalkan' && (
            <button
              type="button"
              onClick={() => {
                setNextStatus('dibatalkan');
                setStatusModalOpen(true);
              }}
              className="font-mono text-xs uppercase tracking-wider text-danger hover:underline cursor-pointer"
            >
              Batalkan Pesanan
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {STEPPER_STAGES.map((st, idx) => {
            const done = currentStageIndex >= 0 && idx < currentStageIndex;
            const current = st.key === order.status;
            return (
              <div
                key={st.key}
                className={`rounded-lg border p-2.5 text-center ${
                  current
                    ? 'border-accent bg-accent text-accent-ink font-bold'
                    : done
                      ? 'border-accent/40 bg-bg text-text'
                      : 'border-line bg-bg text-muted'
                }`}
              >
                <p className="font-mono text-xs uppercase">{idx + 1}. {st.label}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-line pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('rincian')}
          className={`btn min-h-[40px] px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider ${
            activeTab === 'rincian' ? 'btn-primary' : 'btn-ghost'
          }`}
        >
          Rincian Pesanan
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className={`btn min-h-[40px] px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider ${
            activeTab === 'chat' ? 'btn-primary' : 'btn-ghost'
          }`}
        >
          Riwayat Percakapan ({order.chat_logs?.length || 0})
        </button>
      </div>

      {activeTab === 'chat' ? (
        <div className="rounded-xl border border-line bg-surface p-6 space-y-4">
          <h3 className="font-display text-xl uppercase tracking-wide text-text">
            Log Percakapan Chatbot
          </h3>
          {order.chat_logs?.length > 0 ? (
            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
              {order.chat_logs.map((log) => (
                <div
                  key={log.id}
                  className={`flex ${log.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] rounded-xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                      log.role === 'user'
                        ? 'bg-accent text-accent-ink font-medium'
                        : 'bg-bg border border-line text-text'
                    }`}
                  >
                    <p className="font-mono text-xs uppercase opacity-70 mb-1">
                      {log.role === 'user' ? 'Pelanggan' : 'Chatbot'}
                    </p>
                    {log.message}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted">Tidak ada riwayat percakapan chatbot untuk pesanan ini.</p>
          )}
        </div>
      ) : (
        <form onSubmit={handleSaveDetailsAndPrices} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Kiri: Info Pelanggan, Item, Desain */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-xl border border-line bg-surface p-6 space-y-4">
              <h3 className="font-display text-xl uppercase tracking-wide text-text">
                Informasi Pelanggan
              </h3>
              {!order.customer_contact && !order.customer_whatsapp && (
                <p role="alert" className="rounded-lg border border-warning/40 bg-bg px-3 py-2 text-xs text-warning">
                  Belum ada kontak pelanggan (WhatsApp). Tambahkan kontak saat konsultasi.
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="font-mono text-xs uppercase tracking-widest text-muted">Pemesan</p>
                  <p className="font-semibold text-text mt-0.5">{order.customer_name}</p>
                  {order.customer_contact && order.customer_contact !== order.customer_whatsapp && (
                    <p className="text-xs text-muted">{order.customer_contact}</p>
                  )}
                </div>
                <div>
                  <p className="font-mono text-xs uppercase tracking-widest text-muted">WhatsApp pemesan</p>
                  <p className="font-mono text-sm font-semibold text-text mt-0.5">
                    {order.customer_whatsapp || 'Belum tercatat'}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-xs uppercase tracking-widest text-muted">PIC &amp; Sumber</p>
                  <p className="font-medium text-text mt-0.5">{order.pic_name || '—'}</p>
                  <p className="font-mono text-xs uppercase text-accent">{order.source}</p>
                </div>
                <div>
                  <p className="font-mono text-xs uppercase tracking-widest text-muted">Tanggal Order &amp; Pengambilan</p>
                  <p className="font-medium text-text mt-0.5">
                    {formatDate(order.order_date)} →{' '}
                    {order.deadline ? (
                      <>
                        {formatDate(order.deadline)}
                        {order.pickup_time ? ` (${order.pickup_time} WIB)` : ''}
                      </>
                    ) : (
                      <span className="text-warning font-semibold">Belum ditentukan</span>
                    )}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-xs uppercase tracking-widest text-muted">Total Kuantitas</p>
                  <p className="font-mono text-lg font-bold text-accent mt-0.5">{totalQty} pcs</p>
                </div>

                {/* Atur / Ubah Tanggal Pengambilan oleh Admin */}
                <div className="sm:col-span-2 pt-3 border-t border-line/60 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-mono text-xs uppercase tracking-widest text-muted">
                      Atur Tanggal Pengambilan (Admin)
                    </p>
                    {!order.deadline && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-warning/15 text-warning border border-warning/40">
                        Pelanggan belum menentukan tanggal
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      id="od-schedule-deadline"
                      type="date"
                      aria-label="Tanggal pengambilan"
                      value={scheduleDeadline}
                      onChange={(e) => setScheduleDeadline(e.target.value)}
                      className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
                    />
                    <input
                      id="od-schedule-time"
                      type="time"
                      aria-label="Jam pengambilan (opsional)"
                      value={schedulePickupTime}
                      onChange={(e) => setSchedulePickupTime(e.target.value)}
                      className="w-full sm:w-36 min-h-[42px] px-3.5 py-2 rounded-xl border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
                    />
                    <button
                      type="button"
                      onClick={handleSaveSchedule}
                      disabled={savingSchedule || !scheduleDeadline}
                      className="btn btn-primary min-h-[42px] px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider shrink-0"
                    >
                      {savingSchedule ? 'Menyimpan...' : 'Simpan Tanggal'}
                    </button>
                  </div>
                </div>
                {order.order_summary && (
                  <div className="sm:col-span-2 pt-2 border-t border-line/60">
                    <p className="font-mono text-xs uppercase tracking-widest text-muted">Ringkasan Pesanan</p>
                    <p className="text-sm text-text mt-1 whitespace-pre-line">{order.order_summary}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Daftar Item */}
            <div className="rounded-xl border border-line bg-surface p-6 space-y-4">
              <h3 className="font-display text-xl uppercase tracking-wide text-text">
                Item Pesanan
              </h3>
              <div className="space-y-3">
                {(order.items || []).map((item) => (
                  <div key={item.id} className="rounded-xl border border-line bg-bg p-4 text-sm space-y-2">
                    <div className="flex justify-between gap-2">
                      <p className="font-semibold text-text">
                        {item.product_name || item.product_code}
                        {item.variant ? <span className="text-muted font-normal"> · {item.variant}</span> : null}
                      </p>
                      <p className="font-mono font-bold text-accent">{item.quantity} pcs</p>
                    </div>
                    <p className="text-sm text-muted">
                      Bahan: {item.material_name || '—'} • Warna: {item.color_name || '—'}
                    </p>
                    {item.size_mode === 'chart' && item.sizes && (
                      <div className="overflow-x-auto pt-1">
                        <table className="text-sm text-left border border-line rounded">
                          <thead>
                            <tr className="border-b border-line font-mono text-xs text-muted">
                              {Object.keys(item.sizes).map((sz) => (
                                <th key={sz} className="px-2.5 py-1">{sz}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              {Object.values(item.sizes).map((qty, idx) => (
                                <td key={idx} className="px-2.5 py-1 font-mono text-text">{qty}</td>
                              ))}
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    )}
                    {item.size_mode === 'custom' && item.custom_spec && (
                      <p className="text-xs text-text">
                        Ukuran Custom: {item.custom_spec.width_cm} × {item.custom_spec.height_cm} cm
                      </p>
                    )}
                    {item.size_mode === 'none' && (
                      <p className="text-xs text-muted">Ukuran: Jumlah saja</p>
                    )}
                    {item.notes && <p className="text-xs text-muted">Catatan: {item.notes}</p>}

                    <div className="pt-2 border-t border-line/60 flex flex-wrap items-center gap-2">
                      <label htmlFor={`price-${item.id}`} className="font-mono text-xs uppercase tracking-wider text-muted">
                        Harga Satuan (Rp):
                      </label>
                      <input
                        id={`price-${item.id}`}
                        type="number"
                        min="0"
                        value={itemPrices[item.id] ?? ''}
                        onChange={(e) =>
                          setItemPrices((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        placeholder="Opsional"
                        className="w-40 px-3 py-1.5 rounded-lg border border-line bg-surface text-xs text-text focus:outline-none focus:border-accent"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Contoh Desain Pembeli */}
            <div className="rounded-xl border border-line bg-surface p-6">
              <h3 className="font-display text-xl uppercase tracking-wide text-text mb-3">
                Contoh desain pembeli
              </h3>
              {order.designs?.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {order.designs.map((d) => (
                    <div key={d.id} className="rounded-xl border border-line bg-bg p-3 flex items-center gap-3">
                      <a
                        href={d.url}
                        target="_blank"
                        rel="noreferrer"
                        className="shrink-0 block rounded-lg overflow-hidden border border-line hover:border-accent"
                      >
                        <img src={d.url} alt={d.name} className="w-16 h-16 object-cover bg-surface" />
                      </a>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-text truncate">{d.name}</p>
                        <p className="font-mono text-xs text-muted">{(d.size / 1024).toFixed(1)} KB</p>
                        <a
                          href={d.url}
                          download={d.name}
                          className="btn btn-ghost mt-2 inline-flex items-center px-3 py-1 rounded-full font-mono text-xs uppercase tracking-wider"
                        >
                          Unduh
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted">Tidak ada contoh desain.</p>
              )}
            </div>

            {/* Foto Proses & Hasil Produksi (Tampil di Pelacakan Pelanggan) */}
            <div className="rounded-xl border border-line bg-surface p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl uppercase tracking-wide text-text">
                    Foto Proses &amp; Hasil Produksi
                  </h3>
                  <p className="text-xs text-muted mt-0.5">
                    Foto yang diunggah di sini dapat dilihat langsung oleh pelanggan di halaman pelacakan.
                  </p>
                </div>
                {order.status === 'produksi' && (
                  <span className="px-2.5 py-1 rounded-full font-mono text-xs uppercase bg-accent/15 text-accent border border-accent/40">
                    Tahap Produksi
                  </span>
                )}
              </div>

              <div className="rounded-xl border border-line bg-bg p-4 space-y-3">
                <div>
                  <label htmlFor="od-prod-photos" className="block text-xs font-semibold text-text mb-1">
                    Pilih Foto Produksi / Hasil Jadi (JPG, PNG, WEBP, maks 5 MB)
                  </label>
                  <input
                    id="od-prod-photos"
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setPhotoFiles(Array.from(e.target.files || []))}
                    className="block w-full text-xs text-muted file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-accent file:text-accent-ink hover:file:opacity-90 cursor-pointer"
                  />
                  {photoFiles.length > 0 && (
                    <p className="font-mono text-xs text-accent mt-1.5">
                      {photoFiles.length} file siap diunggah
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={photoCaption}
                    onChange={(e) => setPhotoCaption(e.target.value)}
                    placeholder="Keterangan singkat (opsional, mis: Proses jahit / Hasil sablon jadi)"
                    maxLength={255}
                    className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl border border-line bg-surface text-text placeholder:text-muted text-sm focus:outline-none focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={handleUploadProductionPhotos}
                    disabled={uploadingPhotos || photoFiles.length === 0}
                    className="btn btn-primary min-h-[42px] px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider shrink-0"
                  >
                    {uploadingPhotos ? 'Mengunggah...' : 'Unggah Foto'}
                  </button>
                </div>
              </div>

              {order.production_photos?.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {order.production_photos.map((photo) => (
                    <div key={photo.id} className="rounded-xl border border-line bg-bg overflow-hidden flex flex-col">
                      <a
                        href={photo.url}
                        target="_blank"
                        rel="noreferrer"
                        className="block aspect-[4/3] bg-surface overflow-hidden"
                      >
                        <img
                          src={photo.url}
                          alt={photo.caption || photo.name}
                          className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                        />
                      </a>
                      <div className="p-3 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-text truncate">
                            {photo.caption || photo.name}
                          </p>
                          <p className="font-mono text-xs text-muted mt-0.5">
                            {formatDate(photo.created_at)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteProductionPhoto(photo.id)}
                          disabled={deletingPhotoId === photo.id}
                          className="btn btn-ghost px-3 py-1 rounded-full font-mono text-xs uppercase text-danger border-danger/40 hover:bg-danger hover:text-text shrink-0"
                        >
                          {deletingPhotoId === photo.id ? '...' : 'Hapus'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted">
                  Belum ada foto proses atau hasil produksi yang diunggah.
                </p>
              )}
            </div>
          </div>

          {/* Kanan: Pembayaran, Tautan Lacak, Catatan Admin, Riwayat */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-xl border border-line bg-surface p-6 space-y-4">
              <h3 className="font-display text-xl uppercase tracking-wide text-text">
                Ringkasan Pembayaran
              </h3>

              <div>
                <label htmlFor="od-total" className="block text-xs font-semibold text-text mb-1">
                  Total Tagihan (Rp)
                </label>
                <input
                  id="od-total"
                  type="number"
                  min="0"
                  value={totalPayment}
                  onChange={(e) => setTotalPayment(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
                />
              </div>

              <div>
                <label htmlFor="od-dp" className="block text-xs font-semibold text-text mb-1">
                  DP Masuk (Rp)
                </label>
                <input
                  id="od-dp"
                  type="number"
                  min="0"
                  value={downPayment}
                  onChange={(e) => setDownPayment(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
                />
              </div>

              <div className="rounded-lg border border-line bg-bg px-3.5 py-2.5 flex justify-between text-xs">
                <span className="text-muted">Sisa Pembayaran</span>
                <span className="font-mono font-bold text-text">
                  {remainingPayment !== null ? formatRupiah(remainingPayment) : '—'}
                </span>
              </div>

              <div>
                <label htmlFor="od-admin-notes" className="block text-xs font-semibold text-text mb-1">
                  Catatan Admin (Internal, tidak tampil ke pelanggan)
                </label>
                <textarea
                  id="od-admin-notes"
                  rows={3}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="Catatan internal penjahit, vendor, atau revisi..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-bg text-text placeholder:text-muted text-sm focus:outline-none focus:border-accent"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="btn btn-primary w-full min-h-[44px] py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                {saving ? 'Menyimpan...' : 'Simpan Harga, Pembayaran & Catatan'}
              </button>

              {/* Nota Digital DP & Lunas */}
              {((Number(order.down_payment) || 0) > 0 || order.status === 'selesai') && (
                <div className="pt-3 border-t border-line space-y-2">
                  <p className="font-mono text-xs uppercase tracking-widest text-muted">
                    Nota Digital Pembayaran
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(Number(order.down_payment) || 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => setReceiptModalType('dp')}
                        className="btn btn-ghost min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider"
                      >
                        Lihat Nota DP
                      </button>
                    )}
                    {(order.status === 'selesai' ||
                      ((Number(order.total_payment) || 0) > 0 &&
                        (Number(order.down_payment) || 0) >= (Number(order.total_payment) || 0))) && (
                      <button
                        type="button"
                        onClick={() => setReceiptModalType('lunas')}
                        className="btn btn-primary min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider"
                      >
                        Lihat Nota Lunas
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Tautan Lacak */}
            <div className="rounded-xl border border-line bg-surface p-6 space-y-3">
              <p className="font-mono text-xs uppercase tracking-widest text-muted">
                Tautan Pelacakan Pelanggan
              </p>
              <p className="font-mono text-lg font-bold text-accent">{order.order_code}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => copyToClipboard(order.order_code, 'code')}
                  className="btn btn-ghost min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold"
                >
                  {copiedType === 'code' ? 'Tersalin ✓' : 'Salin kode'}
                </button>
                <button
                  type="button"
                  onClick={() => copyToClipboard(trackUrl, 'link')}
                  className="btn btn-ghost min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold"
                >
                  {copiedType === 'link' ? 'Tautan tersalin ✓' : 'Salin tautan'}
                </button>
              </div>
            </div>

            {/* Riwayat Aktivitas */}
            <div className="rounded-xl border border-line bg-surface p-6 space-y-4">
              <h3 className="font-display text-xl uppercase tracking-wide text-text">
                Riwayat Aktivitas
              </h3>
              <div className="space-y-3">
                {(order.status_histories || []).map((h) => (
                  <div key={h.id} className="border-l-2 border-accent pl-3 py-0.5">
                    <p className="text-xs font-semibold text-text">{h.status_label || h.status}</p>
                    {h.note && <p className="text-xs text-muted">{h.note}</p>}
                    <p className="font-mono text-xs text-muted mt-0.5">
                      {formatDate(h.created_at)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Modal Ubah Status (Bottom Sheet di HP) */}
      {statusModalOpen && (
        <div role="dialog" aria-modal="true" aria-label="Ubah Status Pesanan" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <div className="fixed inset-0 bg-bg/70 backdrop-blur-xs" onClick={() => setStatusModalOpen(false)} />
          <form
            onSubmit={handleStatusUpdate}
            className="relative z-10 w-full sm:max-w-md rounded-t-2xl sm:rounded-xl border border-line bg-surface p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl uppercase text-text">Ubah Status Pesanan</h3>
              <button
                type="button"
                onClick={() => setStatusModalOpen(false)}
                aria-label="Tutup modal"
                className="min-w-[40px] min-h-[40px] text-muted hover:text-text"
              >
                ✕
              </button>
            </div>

            <div>
              <label htmlFor="modal-status" className="block text-xs font-semibold text-text mb-1">
                Tahap Baru
              </label>
              <select
                id="modal-status"
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
              >
                {ALL_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {getDarkStatusBadge(st).label} ({st})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="modal-note" className="block text-xs font-semibold text-text mb-1">
                Catatan untuk Pelanggan (tampil di pelacakan)
              </label>
              <textarea
                id="modal-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: Desain sudah dikirim ke WhatsApp untuk ACC..."
                className="w-full px-3.5 py-2 rounded-xl border border-line bg-bg text-text placeholder:text-muted text-sm focus:outline-none focus:border-accent"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStatusModalOpen(false)}
                className="btn btn-ghost min-h-[40px] px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn btn-primary min-h-[40px] px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                {saving ? 'Menyimpan...' : 'Simpan Status'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Konfirmasi Draf */}
      {confirmDraftOpen && (
        <div role="dialog" aria-modal="true" aria-label="Konfirmasi Draf" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-bg/70 backdrop-blur-xs" onClick={() => setConfirmDraftOpen(false)} />
          <div className="relative z-10 w-full max-w-md rounded-xl border border-line bg-surface p-6 space-y-4">
            <h3 className="font-display text-2xl uppercase text-text">Konfirmasi Draf Pesanan?</h3>
            <p className="text-sm text-muted">
              Status pesanan <span className="font-mono text-text font-semibold">{order.order_code}</span> akan dipindahkan dari <strong>Draft</strong> ke <strong>Konsultasi</strong>.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDraftOpen(false)}
                className="btn btn-ghost min-h-[40px] px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDraft}
                disabled={saving}
                className="btn btn-primary min-h-[40px] px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                {saving ? 'Memproses...' : 'Ya, Konfirmasi'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal Nota Digital DP / Lunas */}
      <DigitalReceiptModal
        open={Boolean(receiptModalType)}
        type={receiptModalType || 'dp'}
        order={order}
        onClose={() => setReceiptModalType(null)}
      />
    </div>
  );
}
