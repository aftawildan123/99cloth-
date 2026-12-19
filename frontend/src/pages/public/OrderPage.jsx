import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import ColorPickerDropdown from '../../components/ColorPickerDropdown';
import { apiFetch, apiUpload } from '../../lib/api';
import { todayInputDate, toYmd } from '../../lib/format';

const DEFAULT_ADMIN_WA = '6281804259638';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILES = 5;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

function stripDummy(val) {
  if (!val) return '';
  return String(val).replace(/^\s*\[DUMMY\]\s*/i, '').trim();
}

function normalizeWaPhone(raw) {
  const digits = stripDummy(raw).replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function makeEmptySizes(product) {
  const map = {};
  (product?.sizes || []).forEach((s) => {
    map[s] = 0;
  });
  return map;
}

export default function OrderPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const configuredFromDetail = location.state?.configuredItem || null;
  const initialCode = (configuredFromDetail?.productCode || searchParams.get('produk') || '').toUpperCase();

  const [products, setProducts] = useState([]);
  const [colors, setColors] = useState([]);
  const [whatsappNumber, setWhatsappNumber] = useState(DEFAULT_ADMIN_WA);
  const [loading, setLoading] = useState(true);

  // Data pelanggan
  const [customerName, setCustomerName] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [deadline, setDeadline] = useState('');
  const [deadlineConsult, setDeadlineConsult] = useState(true);
  const [notes, setNotes] = useState(configuredFromDetail?.notes || '');

  // Item produk (mendukung multi-item)
  const [items, setItems] = useState([
    {
      category: configuredFromDetail?.category || '',
      productCode: configuredFromDetail?.productCode || '',
      materialCode: configuredFromDetail?.materialCode || '',
      variant: configuredFromDetail?.variant || '',
      colorName: configuredFromDetail?.colorName || '',
      quantity: String(configuredFromDetail?.quantity ?? 0),
      sizeQuantities: configuredFromDetail?.sizeQuantities || {},
      customSpec: configuredFromDetail?.customSpec || null,
      serverSizeError: '',
    },
  ]);

  // Contoh desain (opsional)
  const [designFiles, setDesignFiles] = useState([]); // [{ id, file, url }]
  const [designError, setDesignError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const designFilesRef = useRef([]);

  // Submit & status upload
  const [submitting, setSubmitting] = useState(false);
  const [uploadingDesigns, setUploadingDesigns] = useState(false);
  const [uploadFailed, setUploadFailed] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  const itemRefs = useRef([]);
  const firstSizeRefs = useRef([]);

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
        const list = (res.products || []).filter((p) => p.is_active !== false);
        setProducts(list);
        setColors(res.colors || []);
        const wa = normalizeWaPhone(res.site_settings?.whatsapp);
        setWhatsappNumber(wa || DEFAULT_ADMIN_WA);

        const matched = list.find((p) => p.code === initialCode) || list[0];
        if (matched) {
          const baseSizes = makeEmptySizes(matched);
          const mergedSizes = configuredFromDetail?.sizeQuantities
            ? { ...baseSizes, ...configuredFromDetail.sizeQuantities }
            : baseSizes;
          const isChart = matched.size_mode === 'chart' && (matched.sizes?.length || 0) > 0;
          const initQty = configuredFromDetail?.quantity ?? (isChart ? 0 : 1);

          setItems([
            {
              category: initialCode ? matched.category || '' : '',
              productCode: matched.code,
              materialCode: configuredFromDetail?.materialCode ?? (matched.materials?.[0]?.code || ''),
              variant: configuredFromDetail?.variant || '',
              colorName: configuredFromDetail?.colorName || '',
              quantity: String(initQty),
              sizeQuantities: mergedSizes,
              customSpec: configuredFromDetail?.customSpec || null,
              serverSizeError: '',
            },
          ]);
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialCode]);

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category).filter(Boolean))),
    [products]
  );

  const updateItem = (idx, updater) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? updater(it) : it)));
  };

  const handleCategoryChange = (idx, newCategory) => {
    const filtered = newCategory
      ? products.filter((p) => p.category === newCategory)
      : products;
    const nextProd = filtered[0] || products[0];
    updateItem(idx, (it) => ({
      ...it,
      category: newCategory,
      productCode: nextProd?.code || '',
      materialCode: nextProd?.materials?.[0]?.code || '',
      quantity: nextProd?.size_mode === 'chart' ? '0' : '1',
      sizeQuantities: makeEmptySizes(nextProd),
      serverSizeError: '',
    }));
  };

  const handleProductChange = (idx, newCode) => {
    const nextProd = products.find((p) => p.code === newCode);
    updateItem(idx, (it) => ({
      ...it,
      productCode: newCode,
      materialCode: nextProd?.materials?.[0]?.code || '',
      quantity: nextProd?.size_mode === 'chart' ? '0' : '1',
      sizeQuantities: makeEmptySizes(nextProd),
      serverSizeError: '',
    }));
  };

  const addItem = () => {
    const defaultProd = products[0];
    setItems((prev) => [
      ...prev,
      {
        category: '',
        productCode: defaultProd?.code || '',
        materialCode: defaultProd?.materials?.[0]?.code || '',
        colorName: '',
        quantity: defaultProd?.size_mode === 'chart' ? '0' : '1',
        sizeQuantities: makeEmptySizes(defaultProd),
        serverSizeError: '',
      },
    ]);
  };

  const removeItem = (idx) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  // Hitung status validasi per item
  const itemValidations = items.map((it, idx) => {
    const prod = products.find((p) => p.code === it.productCode);
    const isChart = prod?.size_mode === 'chart' && (prod?.sizes?.length || 0) > 0;
    const qtyNum = Number(it.quantity);
    const validQty = Number.isInteger(qtyNum) && qtyNum >= 1;

    if (!isChart) {
      return {
        idx,
        isChart: false,
        valid: validQty,
        total: qtyNum,
        target: qtyNum,
        diff: 0,
        statusType: validQty ? 'ok' : 'error',
        helperMsg: validQty ? '' : `Item ${idx + 1} jumlah minimal 1 pcs (bilangan bulat)`,
      };
    }

    let sizesValid = true;
    let total = 0;
    Object.values(it.sizeQuantities).forEach((v) => {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0) sizesValid = false;
      total += Number.isNaN(n) ? 0 : n;
    });

    if (!validQty || !sizesValid) {
      return {
        idx,
        isChart: true,
        valid: false,
        total,
        target: validQty ? qtyNum : 0,
        diff: 0,
        statusType: 'error',
        helperMsg: `Item ${idx + 1} harus memakai bilangan bulat ≥ 0`,
      };
    }

    if (total < qtyNum) {
      const kurang = qtyNum - total;
      return {
        idx,
        isChart: true,
        valid: false,
        total,
        target: qtyNum,
        diff: kurang,
        statusType: 'warning',
        statusText: `Kurang ${kurang} pcs`,
        helperMsg: `Item ${idx + 1} kurang ${kurang} pcs`,
      };
    }

    if (total > qtyNum) {
      const lebih = total - qtyNum;
      return {
        idx,
        isChart: true,
        valid: false,
        total,
        target: qtyNum,
        diff: lebih,
        statusType: 'error',
        statusText: `Kelebihan ${lebih} pcs`,
        helperMsg: `Item ${idx + 1} kelebihan ${lebih} pcs`,
      };
    }

    return {
      idx,
      isChart: true,
      valid: true,
      total,
      target: qtyNum,
      diff: 0,
      statusType: 'ok',
      statusText: `Sesuai ✓ (${total} / ${qtyNum} pcs)`,
      helperMsg: '',
    };
  });

  const invalidItems = itemValidations.filter((v) => !v.valid);
  const hasMismatch = invalidItems.length > 0;

  // Penanganan file desain
  const handleFilesAdded = (fileList) => {
    setDesignError('');
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;

    if (designFiles.length + incoming.length > MAX_FILES) {
      setDesignError(`Maksimal ${MAX_FILES} gambar desain yang dapat dilampirkan.`);
      return;
    }

    const accepted = [];
    for (const f of incoming) {
      if (!ALLOWED_TYPES.includes(f.type)) {
        setDesignError(`"${f.name}" bukan format yang didukung. Gunakan JPG, PNG, atau WEBP.`);
        continue;
      }
      if (f.size > MAX_FILE_BYTES) {
        setDesignError(`"${f.name}" melebihi batas ukuran maksimal 5 MB.`);
        continue;
      }
      accepted.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file: f,
        url: URL.createObjectURL(f),
      });
    }

    if (accepted.length) {
      setDesignFiles((prev) => [...prev, ...accepted]);
    }
  };

  const removeDesignFile = (id) => {
    setDesignFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((f) => f.id !== id);
    });
  };

  const uploadDesignsForOrder = async (orderCode) => {
    if (!designFiles.length) return true;
    setUploadingDesigns(true);
    setUploadFailed(false);
    try {
      const formData = new FormData();
      designFiles.forEach((df) => {
        formData.append('designs[]', df.file);
      });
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
    setError('');

    const cleanWa = customerContact.replace(/[^0-9]/g, '');
    if (!cleanWa) {
      setError('Nomor WhatsApp wajib diisi.');
      document.getElementById('order-whatsapp-input')?.focus();
      return;
    }
    if (!/^(08|628)\d{7,13}$/.test(cleanWa)) {
      setError('Format nomor WhatsApp tidak valid. Gunakan awalan 08 atau 628 (minimal 10 digit angka).');
      document.getElementById('order-whatsapp-input')?.focus();
      return;
    }

    if (hasMismatch) {
      const firstBad = invalidItems[0];
      itemRefs.current[firstBad.idx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => {
        firstSizeRefs.current[firstBad.idx]?.focus();
      }, 200);
      return;
    }

    setSubmitting(true);
    setItems((prev) => prev.map((it) => ({ ...it, serverSizeError: '' })));

    try {
      const payloadItems = items.map((it) => {
        const prod = products.find((p) => p.code === it.productCode);
        const isChart = prod?.size_mode === 'chart' && (prod?.sizes?.length || 0) > 0;
        const qty = Number(it.quantity);

        const itemObj = {
          product_code: it.productCode,
          material_code: it.materialCode || null,
          variant: it.variant || null,
          color_name: it.colorName || null,
          quantity: qty,
          size_mode: isChart ? 'chart' : prod?.size_mode || 'custom',
          custom_spec: !isChart && prod?.size_mode === 'custom' ? (it.customSpec || null) : null,
          notes: notes || null,
        };

        if (isChart) {
          const cleanSizes = {};
          Object.entries(it.sizeQuantities).forEach(([sz, q]) => {
            if (Number(q) > 0) cleanSizes[sz] = Number(q);
          });
          itemObj.sizes = cleanSizes;
        }

        return itemObj;
      });

      const resolvedWa = cleanWa.startsWith('08')
        ? `62${cleanWa.slice(1)}`
        : cleanWa;

      const res = await apiFetch('/api/public/orders', {
        method: 'POST',
        body: JSON.stringify({
          customer_name: customerName,
          customer_contact: resolvedWa,
          customer_whatsapp: `+${resolvedWa}`,
          order_date: toYmd(todayInputDate(0)),
          deadline: deadlineConsult || !deadline ? null : toYmd(deadline),
          order_summary: notes || `${items.length} item pesanan web`,
          items: payloadItems,
        }),
      });

      setResult(res);

      if (designFiles.length > 0) {
        await uploadDesignsForOrder(res.order_code);
      }
    } catch (err) {
      const serverErrors = err.data?.errors;
      if (serverErrors && typeof serverErrors === 'object') {
        let mapped = false;
        setItems((prev) =>
          prev.map((it, idx) => {
            const key = `items.${idx}.sizes`;
            if (serverErrors[key]?.[0]) {
              mapped = true;
              return { ...it, serverSizeError: serverErrors[key][0] };
            }
            return it;
          })
        );
        if (mapped) {
          setError('Periksa kembali rincian ukuran pada item yang ditandai.');
          setSubmitting(false);
          return;
        }
      }
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const copyOrderCode = async () => {
    if (!result?.order_code) return;
    const codeText = result.order_code;
    let ok = false;

    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(codeText);
        ok = true;
      } catch {
        ok = false;
      }
    }

    if (!ok) {
      const textarea = document.createElement('textarea');
      textarea.value = codeText;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } catch {
        // abaikan
      }
      document.body.removeChild(textarea);
    }

    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const resetForm = () => {
    setResult(null);
    setUploadFailed(false);
    designFiles.forEach((f) => URL.revokeObjectURL(f.url));
    setDesignFiles([]);
    setNotes('');
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center font-mono text-xs uppercase tracking-widest text-muted">
        Memuat formulir pemesanan...
      </div>
    );
  }

  const adminWaDigits = normalizeWaPhone(whatsappNumber) || DEFAULT_ADMIN_WA;
  let waConfirmText = '';
  if (result?.order_code) {
    const nowWib = new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Jakarta',
    }).format(new Date()).replace('.', ':');

    const deadlineLabel =
      !deadlineConsult && deadline
        ? new Intl.DateTimeFormat('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          }).format(new Date(`${deadline}T00:00:00`))
        : 'Ditentukan setelah konsultasi dengan admin';

    const lines = [
      'Halo Admin Konveksi 99. Saya ingin melanjutkan konsultasi desain dan pembayaran.',
      '',
      `Kode pesanan: ${result.order_code}`,
      '',
      'Ringkasan pesanan:',
      `- Dibuat: ${nowWib} WIB`,
      `- Atas nama: ${customerName}`,
      `- WhatsApp: ${customerContact}`,
      `- Target pengambilan: ${deadlineLabel}`,
    ];

    items.forEach((it, idx) => {
      const prod = products.find((p) => p.code === it.productCode);
      const mat = prod?.materials?.find((m) => m.code === it.materialCode);
      lines.push('');
      lines.push(`${idx + 1}. ${prod?.name || it.productCode}`);
      lines.push(`- Jumlah: ${it.quantity} pcs`);
      if (mat?.name || it.materialCode) {
        lines.push(`- Bahan: ${mat?.name || it.materialCode}`);
      }
      if (it.variant) {
        lines.push(`- Varian: ${it.variant}`);
      }
      if (it.colorName) {
        lines.push(`- Warna: ${it.colorName}`);
      }
      if (prod?.size_mode === 'chart' && it.sizeQuantities) {
        const szText = Object.entries(it.sizeQuantities)
          .filter(([, q]) => Number(q) > 0)
          .map(([sz, q]) => `${sz} ${q}`)
          .join(', ');
        if (szText) {
          lines.push(`- Jumlah per ukuran: ${szText}`);
        }
      } else if (prod?.size_mode === 'custom' && it.customSpec) {
        lines.push(`- Ukuran custom: ${it.customSpec.width_cm} x ${it.customSpec.height_cm} cm`);
      }
    });

    if (notes.trim()) {
      lines.push('');
      lines.push(`Catatan: ${notes.trim()}`);
    }

    waConfirmText = encodeURIComponent(lines.join('\n'));
  }

  return (
    <div className="py-12 sm:py-16 bg-bg text-text">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-accent">
            PENGAJUAN PRODUKSI · SURABAYA
          </p>
          <h1 className="mt-2 font-display text-5xl sm:text-6xl uppercase tracking-wide text-text leading-none">
            Ajukan Pesanan
          </h1>
          <p className="mt-2 text-sm text-muted">
            Lengkapi data di bawah ini untuk memulai konsultasi pesanan. Harga ditentukan admin setelah konsultasi.
          </p>
        </div>

        {result ? (
          <div className="mt-8 rounded-xl border border-line bg-surface p-6 sm:p-8 space-y-6">
            <span className="inline-block px-3 py-1 rounded-full bg-success/20 text-success font-mono text-xs uppercase tracking-widest">
              Pengajuan Terkirim
            </span>

            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-muted">
                KODE PESANAN ANDA
              </p>
              <p className="mt-1 font-display text-4xl sm:text-5xl tracking-wider text-accent">
                {result.order_code}
              </p>
              <p className="mt-2 text-sm text-muted">
                Simpan kode ini. Kode dipakai untuk melacak pesanan dan menghubungi admin.
              </p>
            </div>

            <div aria-live="polite" className="sr-only">
              {copied ? 'Kode pesanan tersalin ke clipboard.' : ''}
            </div>

            {uploadFailed && (
              <div role="alert" className="rounded-xl border border-warning/40 bg-warning/10 p-4 space-y-3 text-xs">
                <p className="font-semibold text-warning">
                  Pesanan tercatat, tetapi gambar belum terunggah.
                </p>
                <p className="text-text/90">
                  Anda dapat mencoba mengunggah ulang di bawah ini atau mengirimkan contoh desain melalui WhatsApp kepada admin.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={uploadingDesigns}
                    onClick={() => uploadDesignsForOrder(result.order_code)}
                    className="btn btn-primary min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
                  >
                    {uploadingDesigns ? 'Mengunggah...' : 'Coba unggah lagi'}
                  </button>
                  {whatsappNumber && (
                    <a
                      href={`https://wa.me/${whatsappNumber}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-ghost min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider inline-flex items-center"
                    >
                      Kirim via WhatsApp ↗
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <a
                href={`https://wa.me/${adminWaDigits}?text=${waConfirmText}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                Konfirmasi &amp; Konsultasi ke WA Admin (Mas Deni) ↗
              </a>

              <button
                type="button"
                onClick={copyOrderCode}
                className="btn btn-ghost min-h-[44px] px-6 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                {copied ? 'Tersalin ✓' : 'Salin kode'}
              </button>

              <Link
                to={`/lacak/${encodeURIComponent(result.order_code)}`}
                className="btn btn-ghost inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                Lacak pesanan ↗
              </Link>

              <button
                type="button"
                onClick={resetForm}
                className="btn btn-ghost inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                Buat pengajuan baru
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 rounded-xl border border-line bg-surface p-6 sm:p-8 space-y-6">
            {error && (
              <div role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-3.5 text-xs text-danger">
                {error}
              </div>
            )}

            {/* 01 Data Pelanggan */}
            <div className="space-y-4">
              <p className="font-mono text-xs uppercase tracking-widest text-accent">
                01 · DATA PELANGGAN
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-text mb-1.5">
                    Nama Pemesan / Instansi *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Contoh: Himpunan Mahasiswa Teknik"
                    className="w-full px-4 py-2.5 rounded-xl border border-line bg-bg text-text placeholder:text-muted text-sm focus:outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label htmlFor="order-whatsapp-input" className="block text-xs font-semibold text-text mb-1.5">
                    Nomor WhatsApp (Wajib, angka saja) <span className="text-accent">*</span>
                  </label>
                  <input
                    id="order-whatsapp-input"
                    type="tel"
                    inputMode="numeric"
                    pattern="(08|628)[0-9]{7,13}"
                    minLength={10}
                    maxLength={15}
                    required
                    value={customerContact}
                    onChange={(e) => setCustomerContact(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="Contoh: 081234567890"
                    className="w-full px-4 py-2.5 rounded-xl border border-line bg-bg text-text placeholder:text-muted text-sm focus:outline-none focus:border-accent"
                  />
                  <p className="mt-1 text-xs text-muted">
                    Wajib diisi agar admin dapat menghubungi Anda (awalan 08 atau 628, min. 10 digit).
                  </p>
                </div>
              </div>
              <div className="space-y-3">
                <label className="block text-sm font-semibold text-text">
                  Tanggal Pengambilan
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setDeadlineConsult(true);
                      setDeadline('');
                    }}
                    className={`text-left rounded-xl border-2 p-3.5 transition-colors cursor-pointer ${
                      deadlineConsult
                        ? 'border-accent bg-accent/10 text-text'
                        : 'border-line bg-bg text-muted hover:border-accent/50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${
                          deadlineConsult
                            ? 'border-accent bg-accent text-accent-ink'
                            : 'border-line bg-surface'
                        }`}
                      >
                        {deadlineConsult ? '✓' : ''}
                      </span>
                      <span className="text-sm font-semibold text-text">
                        Ditentukan setelah konsultasi
                      </span>
                    </div>
                    <p className="mt-1 pl-7 text-xs text-muted">
                      Jadwal bebas, tanggal pengambilan disepakati bersama admin.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDeadlineConsult(false);
                      if (!deadline) setDeadline(todayInputDate(14));
                    }}
                    className={`text-left rounded-xl border-2 p-3.5 transition-colors cursor-pointer ${
                      !deadlineConsult
                        ? 'border-accent bg-accent/10 text-text'
                        : 'border-line bg-bg text-muted hover:border-accent/50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${
                          !deadlineConsult
                            ? 'border-accent bg-accent text-accent-ink'
                            : 'border-line bg-surface'
                        }`}
                      >
                        {!deadlineConsult ? '✓' : ''}
                      </span>
                      <span className="text-sm font-semibold text-text">
                        Pilih tanggal sendiri
                      </span>
                    </div>
                    <p className="mt-1 pl-7 text-xs text-muted">
                      Tentukan target tanggal pengambilan sesuai kebutuhan acara Anda.
                    </p>
                  </button>
                </div>

                {!deadlineConsult && (
                  <div className="sm:w-1/2 pt-1">
                    <label htmlFor="order-deadline-input" className="block text-xs font-semibold text-text mb-1.5">
                      Pilih Tanggal Pengambilan *
                    </label>
                    <input
                      id="order-deadline-input"
                      type="date"
                      min={todayInputDate(0)}
                      value={deadline}
                      onChange={(e) => setDeadline(e.target.value)}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* 02 Item Produk & Ukuran */}
            <div className="space-y-5 border-t border-line pt-6">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-xs uppercase tracking-widest text-accent">
                  02 · ITEM PRODUK &amp; UKURAN
                </p>
                <button
                  type="button"
                  onClick={addItem}
                  className="btn btn-ghost px-4 py-1.5 rounded-full font-mono text-xs uppercase tracking-wider"
                >
                  + Tambah Item
                </button>
              </div>

              {items.map((it, idx) => {
                const filteredProducts = it.category
                  ? products.filter((p) => p.category === it.category)
                  : products;
                const selectedProduct = products.find((p) => p.code === it.productCode);
                const isChart =
                  selectedProduct?.size_mode === 'chart' &&
                  (selectedProduct?.sizes?.length || 0) > 0;
                const val = itemValidations[idx];
                const isMismatch = isChart && !val.valid;

                return (
                  <div
                    key={idx}
                    ref={(el) => (itemRefs.current[idx] = el)}
                    className="rounded-xl border border-line bg-bg p-4 sm:p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs uppercase tracking-widest text-muted">
                        Item #{idx + 1}
                      </span>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          className="btn btn-ghost px-3 py-1 rounded-full font-mono text-xs uppercase tracking-wider"
                        >
                          Hapus
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-text mb-1.5">
                          Kategori
                        </label>
                        <select
                          value={it.category}
                          onChange={(e) => handleCategoryChange(idx, e.target.value)}
                          className="w-full px-4 py-2.5 rounded-xl border border-line bg-surface text-text text-sm focus:outline-none focus:border-accent"
                        >
                          <option value="">Semua kategori</option>
                          {categories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-text mb-1.5">
                          Jenis Produk *
                        </label>
                        <select
                          value={it.productCode}
                          onChange={(e) => handleProductChange(idx, e.target.value)}
                          className="w-full px-4 py-2.5 rounded-xl border border-line bg-surface text-text text-sm focus:outline-none focus:border-accent"
                        >
                          {filteredProducts.map((p) => (
                            <option key={p.code} value={p.code}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-text mb-1.5">
                          Pilihan Bahan
                        </label>
                        <select
                          value={it.materialCode}
                          onChange={(e) =>
                            updateItem(idx, (cur) => ({ ...cur, materialCode: e.target.value }))
                          }
                          className="w-full px-4 py-2.5 rounded-xl border border-line bg-surface text-text text-sm focus:outline-none focus:border-accent"
                        >
                          <option value="">Konsultasikan nanti</option>
                          {(selectedProduct?.materials || []).map((m) => (
                            <option key={m.code} value={m.code}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-text mb-1.5">
                          Warna Kain
                        </label>
                        <ColorPickerDropdown
                          value={it.colorName}
                          onChange={(val) =>
                            updateItem(idx, (cur) => ({ ...cur, colorName: val }))
                          }
                          colors={colors}
                          customValue="Custom (Sesuai Desain)"
                          customLabel="Custom (Sesuai Desain)"
                          surfaceClass="bg-surface"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-text mb-1.5">
                          {isChart ? 'Jumlah Total (Otomatis dari Ukuran)' : 'Jumlah Target (pcs) *'}
                        </label>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          required
                          readOnly={isChart}
                          value={it.quantity}
                          onChange={(e) =>
                            updateItem(idx, (cur) => ({
                              ...cur,
                              quantity: e.target.value,
                              serverSizeError: '',
                            }))
                          }
                          className="w-full px-4 py-2.5 rounded-xl border border-line bg-surface text-text text-sm read-only:opacity-80 focus:outline-none focus:border-accent"
                        />
                      </div>
                    </div>

                    {isChart && (
                      <div
                        className={`rounded-xl border p-4 space-y-3 ${
                          isMismatch || it.serverSizeError
                            ? 'border-danger bg-danger/5'
                            : 'border-line bg-surface'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-text">
                            Rincian Jumlah per Ukuran
                          </span>
                          <span
                            className={`font-mono text-xs font-bold ${
                              val.statusType === 'ok'
                                ? 'text-success'
                                : val.statusType === 'warning'
                                ? 'text-warning'
                                : 'text-danger'
                            }`}
                          >
                            {val.statusText || val.helperMsg}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                          {selectedProduct.sizes.map((sz, szIdx) => (
                            <div
                              key={sz}
                              className="rounded-xl border border-line bg-bg p-2 text-center"
                            >
                              <label className="block font-mono text-xs font-bold text-text mb-1">
                                {sz}
                              </label>
                              <input
                                ref={
                                  szIdx === 0
                                    ? (el) => (firstSizeRefs.current[idx] = el)
                                    : undefined
                                }
                                type="number"
                                min="0"
                                step="1"
                                value={it.sizeQuantities[sz] ?? 0}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  updateItem(idx, (cur) => {
                                    const nextSizes = {
                                      ...cur.sizeQuantities,
                                      [sz]: raw === '' ? 0 : raw,
                                    };
                                    const sum = Object.values(nextSizes).reduce(
                                      (acc, v) => acc + (Number(v) || 0),
                                      0
                                    );
                                    return {
                                      ...cur,
                                      serverSizeError: '',
                                      quantity: String(sum),
                                      sizeQuantities: nextSizes,
                                    };
                                  });
                                }}
                                className="w-full text-center px-2 py-1 rounded-lg border border-line bg-surface text-text text-sm focus:outline-none focus:border-accent"
                              />
                            </div>
                          ))}
                        </div>

                        {(isMismatch || it.serverSizeError) && (
                          <p role="alert" className="text-xs text-danger font-medium">
                            {it.serverSizeError ||
                              `Total rincian ukuran (${val.total} pcs) belum sama dengan jumlah target (${val.target} pcs).`}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* 03 Contoh Desain (opsional) */}
            <div className="space-y-3 border-t border-line pt-6">
              <p className="font-mono text-xs uppercase tracking-widest text-accent">
                03 · CONTOH DESAIN (OPSIONAL)
              </p>
              <p className="text-xs text-muted">
                Unggah maksimal 5 gambar (JPG, PNG, atau WEBP), maksimal 5 MB per gambar.
              </p>

              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  handleFilesAdded(e.dataTransfer.files);
                }}
                className={`block rounded-xl border border-dashed p-6 text-center cursor-pointer transition-colors ${
                  dragActive
                    ? 'border-accent bg-accent/10'
                    : 'border-line bg-bg hover:border-accent'
                }`}
              >
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    handleFilesAdded(e.target.files);
                    e.target.value = '';
                  }}
                />
                <p className="text-xs font-semibold text-text">
                  Klik untuk memilih gambar atau seret file ke sini
                </p>
                <p className="mt-1 font-mono text-xs uppercase tracking-wider text-muted">
                  {designFiles.length} / {MAX_FILES} GAMBAR DIPILIH
                </p>
              </label>

              {designError && (
                <p role="alert" className="text-xs text-danger font-medium">
                  {designError}
                </p>
              )}

              {designFiles.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  {designFiles.map((df) => (
                    <div
                      key={df.id}
                      className="flex items-center gap-3 rounded-xl border border-line bg-bg p-2.5"
                    >
                      <img
                        src={df.url}
                        alt={df.file.name}
                        className="w-14 h-14 rounded-lg object-cover bg-surface shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-text truncate">{df.file.name}</p>
                        <p className="font-mono text-xs text-muted">
                          {formatBytes(df.file.size)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeDesignFile(df.id)}
                        aria-label={`Hapus ${df.file.name}`}
                        className="btn btn-ghost px-3 py-1.5 rounded-full font-mono text-xs uppercase tracking-wider shrink-0"
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 04 Catatan Desain */}
            <div className="space-y-3 border-t border-line pt-6">
              <p className="font-mono text-xs uppercase tracking-widest text-accent">
                04 · CATATAN DESAIN
              </p>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Jelaskan posisi logo, bordir/sablon, atau permintaan khusus lainnya..."
                className="w-full px-4 py-2.5 rounded-xl border border-line bg-bg text-text placeholder:text-muted text-sm focus:outline-none focus:border-accent"
              />
            </div>

            {/* Tombol Kirim & Teks Bantu */}
            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-warning">
                {hasMismatch && (
                  <p role="alert">
                    Lengkapi rincian ukuran:{' '}
                    {invalidItems.map((v) => v.helperMsg).join('; ')}.
                  </p>
                )}
                {uploadingDesigns && (
                  <p className="font-mono text-accent">Mengunggah contoh desain...</p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || uploadingDesigns || hasMismatch}
                className="btn btn-primary min-h-[44px] px-7 py-3 rounded-full text-xs font-semibold uppercase tracking-wider shrink-0"
              >
                {submitting
                  ? 'Mengirim Pesanan...'
                  : uploadingDesigns
                  ? 'Mengunggah Desain...'
                  : 'Kirim Pengajuan Pesanan'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
