import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, apiUpload } from '../../lib/api';
import { clearCart, readCart } from '../../lib/cart';
import { todayInputDate, toYmd } from '../../lib/format';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILES = 5;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

function stripDummy(val) {
  if (!val) return '';
  return String(val).replace(/^\s*\[DUMMY\]\s*/i, '').trim();
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function normalizeWhatsApp(raw) {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (!digits) return { valid: false, normalized: '', error: 'Nomor WhatsApp wajib diisi.' };
  if (/^08[0-9]{7,13}$/.test(digits)) {
    return { valid: true, normalized: `62${digits.slice(1)}`, error: '' };
  }
  if (/^628[0-9]{7,13}$/.test(digits)) {
    return { valid: true, normalized: digits, error: '' };
  }
  return {
    valid: false,
    normalized: digits,
    error: 'Format WhatsApp harus diawali 08 atau 628 (contoh: 081234567890).',
  };
}

function daysFromToday(dateStr) {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function formatSizesSummary(item) {
  if (item.sizeMode === 'chart' && item.sizeQuantities) {
    return Object.entries(item.sizeQuantities)
      .filter(([, q]) => q > 0)
      .map(([k, v]) => `${k}(${v})`)
      .join(', ');
  }
  if (item.sizeMode === 'custom' && item.customSpec) {
    return `${item.customSpec.width_cm} × ${item.customSpec.height_cm} cm`;
  }
  return 'Tanpa rincian ukuran';
}

export default function Checkout() {
  const [cartItems, setCartItems] = useState(() => readCart());
  const [whatsappAdmin, setWhatsappAdmin] = useState('');

  const [customerName, setCustomerName] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [deadline, setDeadline] = useState(todayInputDate(21));
  const [notes, setNotes] = useState('');

  const [designFiles, setDesignFiles] = useState([]);
  const [designError, setDesignError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const designFilesRef = useRef([]);

  const [submitting, setSubmitting] = useState(false);
  const [uploadingDesigns, setUploadingDesigns] = useState(false);
  const [uploadFailed, setUploadFailed] = useState(false);
  const [error, setError] = useState('');
  const [rateLimited, setRateLimited] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    designFilesRef.current = designFiles;
  }, [designFiles]);

  useEffect(() => {
    return () => {
      designFilesRef.current.forEach((f) => URL.revokeObjectURL(f.url));
    };
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch('/api/public/catalog')
      .then((res) => {
        if (!active) return;
        const wa = stripDummy(res.site_settings?.whatsapp).replace(/[^0-9]/g, '');
        setWhatsappAdmin(wa);
      })
      .catch(() => {});

    const sync = () => setCartItems(readCart());
    window.addEventListener('cart:updated', sync);
    return () => {
      active = false;
      window.removeEventListener('cart:updated', sync);
    };
  }, []);

  const minDate = todayInputDate(0);
  const deadlineDays = useMemo(() => daysFromToday(deadline), [deadline]);
  const showShortDeadlineWarning = deadlineDays !== null && deadlineDays >= 0 && deadlineDays < 21;
  const totalPcs = cartItems.reduce((sum, it) => sum + (it.quantity || 0), 0);

  const handleAddFiles = (fileList) => {
    setDesignError('');
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;

    if (designFiles.length + incoming.length > MAX_FILES) {
      setDesignError(`Maksimal ${MAX_FILES} gambar desain per pesanan.`);
      return;
    }

    const next = [];
    for (const file of incoming) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setDesignError(`Format "${file.name}" tidak didukung. Gunakan JPG, PNG, atau WEBP.`);
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setDesignError(`Ukuran "${file.name}" melebihi batas 5 MB.`);
        return;
      }
      next.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        url: URL.createObjectURL(file),
      });
    }
    setDesignFiles((prev) => [...prev, ...next]);
  };

  const removeDesignFile = (id) => {
    setDesignFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((f) => f.id !== id);
    });
    setDesignError('');
  };

  const uploadDesigns = async (orderCode) => {
    if (designFiles.length === 0) return true;
    setUploadingDesigns(true);
    setUploadFailed(false);
    try {
      const formData = new FormData();
      designFiles.forEach((f) => formData.append('designs[]', f.file));
      await apiUpload(`/api/public/orders/${encodeURIComponent(orderCode)}/designs`, formData);
      return true;
    } catch {
      setUploadFailed(true);
      return false;
    } finally {
      setUploadingDesigns(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || cartItems.length === 0) return;

    setError('');
    setRateLimited(false);
    setFieldErrors({});

    const nextFieldErrors = {};
    if (!customerName.trim()) {
      nextFieldErrors.customer_name = 'Nama pemesan atau instansi wajib diisi.';
    }

    const waCheck = normalizeWhatsApp(customerContact);
    if (!waCheck.valid) {
      nextFieldErrors.customer_contact = waCheck.error;
    }

    if (!deadline || (deadlineDays !== null && deadlineDays < 0)) {
      nextFieldErrors.deadline = 'Tanggal pengambilan tidak boleh sebelum hari ini.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError('Periksa kembali kolom yang bertanda merah.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        customer_name: customerName.trim(),
        customer_contact: waCheck.normalized,
        order_date: toYmd(new Date()),
        deadline: toYmd(deadline),
        order_summary: notes.trim() || null,
        items: cartItems.map((it) => ({
          product_code: it.productCode,
          material_code: it.materialCode || null,
          variant: it.variant || null,
          color_name: it.colorName || null,
          quantity: it.quantity,
          size_mode: it.sizeMode || 'chart',
          sizes: it.sizeMode === 'chart' ? it.sizeQuantities : null,
          custom_spec: it.sizeMode === 'custom' ? it.customSpec : null,
          notes: it.notes || null,
        })),
      };

      const res = await apiFetch('/api/public/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      const orderCode = res.order_code || res.data?.order_code;
      const submittedSummary = `${cartItems.length} produk (${totalPcs} pcs)`;
      clearCart();
      setCartItems([]);
      setResult({
        order_code: orderCode,
        summary: submittedSummary,
      });

      if (designFiles.length > 0 && orderCode) {
        await uploadDesigns(orderCode);
      }
    } catch (err) {
      if (err?.status === 429) {
        setRateLimited(true);
        setError('Terlalu banyak percobaan. Tunggu 1 menit atau lanjutkan lewat WhatsApp admin.');
      } else if (err?.status === 422 && err?.data?.errors) {
        const mapped = {};
        Object.entries(err.data.errors).forEach(([k, msgs]) => {
          mapped[k] = Array.isArray(msgs) ? msgs[0] : String(msgs);
        });
        setFieldErrors(mapped);
        setError(err.message || 'Validasi gagal. Periksa kembali isian Anda.');
      } else {
        setError('Gagal mengirim, coba lagi.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    if (!result?.order_code) return;
    const text = result.order_code;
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
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  if (result) {
    const trackUrl = `${window.location.origin}/lacak/${result.order_code}`;
    const waSaveText = encodeURIComponent(
      `Pesanan 99 Cloth Surabaya\nKode pesanan: ${result.order_code}\nLacak di: ${trackUrl}`
    );

    return (
      <div className="bg-bg text-text py-14 sm:py-20">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-accent bg-surface p-6 sm:p-8 space-y-6 text-center">
            <p className="font-mono text-xs uppercase tracking-widest text-accent">
              Pesanan Diajukan
            </p>
            <h1 className="font-display text-4xl sm:text-5xl uppercase tracking-wide text-text">
              Pesanan Berhasil Dicatat
            </h1>
            <p className="text-sm text-muted">
              Simpan kode ini. Kode dipakai untuk melacak pesanan dan menghubungi admin. Harga dikonfirmasi admin.
            </p>

            <div className="rounded-xl border border-line bg-bg p-5 space-y-2">
              <p className="font-mono text-xs uppercase tracking-widest text-muted">
                Kode Pesanan Anda
              </p>
              <p className="font-mono text-2xl sm:text-3xl font-bold text-accent tracking-wider">
                {result.order_code}
              </p>
              <p className="text-xs text-muted">{result.summary}</p>
            </div>

            {uploadingDesigns && (
              <p className="font-mono text-xs text-muted">Mengunggah contoh desain...</p>
            )}

            {uploadFailed && (
              <div role="alert" className="rounded-xl border border-danger/50 bg-bg p-4 text-xs text-danger space-y-2">
                <p>Pesanan tercatat, tetapi gambar belum terunggah.</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => uploadDesigns(result.order_code)}
                    disabled={uploadingDesigns}
                    className="btn btn-primary px-4 py-2 rounded-full text-xs font-semibold"
                  >
                    Coba unggah lagi
                  </button>
                  {whatsappAdmin && (
                    <a
                      href={`https://wa.me/${whatsappAdmin}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-ghost px-4 py-2 rounded-full text-xs font-semibold"
                    >
                      Kirim desain via WhatsApp
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="btn btn-ghost min-h-[44px] px-6 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                {copied ? 'Tersalin ✓' : 'Salin kode'}
              </button>
              <a
                href={`https://wa.me/?text=${waSaveText}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost min-h-[44px] px-6 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                Simpan ke WhatsApp
              </a>
              <Link
                to={`/lacak/${encodeURIComponent(result.order_code)}`}
                className="btn btn-primary inline-flex items-center justify-center min-h-[44px] px-7 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                Lacak pesanan
              </Link>
            </div>

            <span className="sr-only" aria-live="polite">
              {copied ? 'Kode pesanan disalin ke clipboard.' : ''}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-bg text-text py-12 sm:py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-accent">
            99 CLOTH SURABAYA
          </p>
          <h1 className="mt-2 font-display text-5xl sm:text-6xl uppercase tracking-wide text-text leading-none">
            Checkout Pesanan
          </h1>
          <p className="mt-2 text-sm text-muted">
            Lengkapi data pemesan dan jadwal pengambilan. Semua item di keranjang akan dikirim dalam satu pesanan.
          </p>
        </div>

        {cartItems.length === 0 ? (
          <div className="rounded-xl border border-line bg-surface p-10 text-center space-y-4">
            <p className="font-display text-3xl uppercase text-text">Keranjang Kosong</p>
            <p className="text-sm text-muted">
              Tambahkan produk ke keranjang terlebih dahulu sebelum melakukan checkout.
            </p>
            <Link
              to="/katalog"
              className="btn btn-primary inline-flex items-center justify-center min-h-[44px] px-7 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
            >
              Lihat Katalog
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-6">
              <div className="rounded-xl border border-line bg-surface p-6 space-y-4">
                <h2 className="font-display text-2xl uppercase tracking-wide text-text">
                  Data Pemesan
                </h2>

                <div>
                  <label htmlFor="co-name" className="block font-mono text-xs uppercase tracking-wider text-muted mb-1.5">
                    Nama Pemesan / Instansi <span className="text-accent">*</span>
                  </label>
                  <input
                    id="co-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Contoh: BEM Fakultas Teknik / Budi Santoso"
                    className="w-full min-h-[44px] rounded-xl border border-line bg-bg px-4 text-sm text-text placeholder:text-muted focus:outline-none focus:border-accent"
                  />
                  {fieldErrors.customer_name && (
                    <p role="alert" className="mt-1 text-xs text-danger">{fieldErrors.customer_name}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="co-wa" className="block font-mono text-xs uppercase tracking-wider text-muted mb-1.5">
                    Nomor WhatsApp <span className="text-accent">*</span>
                  </label>
                  <input
                    id="co-wa"
                    type="tel"
                    value={customerContact}
                    onChange={(e) => setCustomerContact(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="w-full min-h-[44px] rounded-xl border border-line bg-bg px-4 text-sm text-text placeholder:text-muted focus:outline-none focus:border-accent"
                  />
                  {fieldErrors.customer_contact && (
                    <p role="alert" className="mt-1 text-xs text-danger">{fieldErrors.customer_contact}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="co-deadline" className="block font-mono text-xs uppercase tracking-wider text-muted mb-1.5">
                    Tanggal Pengambilan <span className="text-accent">*</span>
                  </label>
                  <input
                    id="co-deadline"
                    type="date"
                    min={minDate}
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full sm:w-64 min-h-[44px] rounded-xl border border-line bg-bg px-4 text-sm text-text focus:outline-none focus:border-accent"
                  />
                  {fieldErrors.deadline && (
                    <p role="alert" className="mt-1 text-xs text-danger">{fieldErrors.deadline}</p>
                  )}
                  {showShortDeadlineWarning && !fieldErrors.deadline && (
                    <p className="mt-1.5 rounded-lg border border-warning/40 bg-bg px-3 py-2 text-xs text-warning">
                      Tenggat kurang dari 21 hari. Admin akan mengonfirmasi ketersediaan jadwal produksi terlebih dahulu.
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="co-notes" className="block font-mono text-xs uppercase tracking-wider text-muted mb-1.5">
                    Catatan Tambahan (Opsional)
                  </label>
                  <textarea
                    id="co-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Info tambahan pengambilan atau instruksi umum..."
                    className="w-full rounded-xl border border-line bg-bg px-4 py-2.5 text-sm text-text placeholder:text-muted focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              {/* Unggah Contoh Desain */}
              <div className="rounded-xl border border-line bg-surface p-6 space-y-4">
                <div>
                  <h2 className="font-display text-2xl uppercase tracking-wide text-text">
                    Contoh Desain (Opsional)
                  </h2>
                  <p className="text-xs text-muted mt-0.5">
                    Maksimal 5 gambar (JPG, PNG, WEBP), ukuran maks 5 MB per gambar.
                  </p>
                </div>

                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    handleAddFiles(e.dataTransfer.files);
                  }}
                  className={`block cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                    dragActive ? 'border-accent bg-bg' : 'border-line bg-bg/60 hover:border-accent'
                  }`}
                >
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleAddFiles(e.target.files)}
                    className="sr-only"
                  />
                  <p className="text-xs font-medium text-text">
                    Klik atau seret gambar desain ke sini
                  </p>
                  <p className="font-mono text-xs uppercase tracking-wider text-muted mt-1">
                    {designFiles.length} / {MAX_FILES} gambar dipilih
                  </p>
                </label>

                {designError && (
                  <p role="alert" className="text-xs text-danger">{designError}</p>
                )}

                {designFiles.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {designFiles.map((df) => (
                      <div key={df.id} className="flex items-center gap-3 rounded-xl border border-line bg-bg p-2.5">
                        <img
                          src={df.url}
                          alt={df.file.name}
                          className="w-12 h-12 rounded-lg object-cover bg-surface shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-text truncate">{df.file.name}</p>
                          <p className="font-mono text-xs text-muted">{formatBytes(df.file.size)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeDesignFile(df.id)}
                          aria-label={`Hapus ${df.file.name}`}
                          className="min-w-[36px] min-h-[36px] text-muted hover:text-danger"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {error && (
                <div role="alert" className="rounded-xl border border-danger/50 bg-surface p-4 space-y-2">
                  <p className="text-xs text-danger font-medium">{error}</p>
                  {rateLimited && whatsappAdmin && (
                    <a
                      href={`https://wa.me/${whatsappAdmin}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-ghost inline-flex items-center px-4 py-2 rounded-full text-xs font-semibold"
                    >
                      Lanjutkan via WhatsApp Admin
                    </a>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || cartItems.length === 0}
                className="btn btn-primary w-full min-h-[48px] px-7 py-3 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                {submitting ? 'Sedang mengirim pesanan...' : 'Kirim Pengajuan Pesanan'}
              </button>
            </form>

            {/* Panel Ringkasan Keranjang */}
            <aside className="lg:col-span-5 rounded-xl border border-line bg-surface p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h2 className="font-display text-2xl uppercase tracking-wide text-text">
                  Ringkasan Keranjang
                </h2>
                <Link to="/keranjang" className="font-mono text-xs uppercase tracking-wider text-muted hover:text-accent">
                  Ubah
                </Link>
              </div>

              <div className="space-y-3">
                {cartItems.map((it, idx) => (
                  <div key={it.id} className="rounded-xl border border-line bg-bg p-3.5 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-text">
                        {idx + 1}. {it.productName || it.productCode}
                      </span>
                      <span className="font-mono font-bold text-accent">{it.quantity} pcs</span>
                    </div>
                    <p className="text-muted">
                      {it.materialName || it.materialCode || 'Tanpa bahan'}
                      {it.variant ? ` · ${it.variant}` : ''}
                      {it.colorName ? ` · ${it.colorName}` : ''}
                    </p>
                    <p className="font-mono text-xs text-muted">{formatSizesSummary(it)}</p>
                    {fieldErrors[`items.${idx}.sizes`] && (
                      <p role="alert" className="text-danger">{fieldErrors[`items.${idx}.sizes`]}</p>
                    )}
                    {fieldErrors[`items.${idx}.variant`] && (
                      <p role="alert" className="text-danger">{fieldErrors[`items.${idx}.variant`]}</p>
                    )}
                  </div>
                ))}
              </div>

              <div className="border-t border-line pt-3 space-y-1">
                <div className="flex justify-between text-sm font-semibold text-text">
                  <span>Total</span>
                  <span>{cartItems.length} produk · {totalPcs} pcs</span>
                </div>
                <p className="text-xs text-muted">Harga dikonfirmasi admin setelah konsultasi</p>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
