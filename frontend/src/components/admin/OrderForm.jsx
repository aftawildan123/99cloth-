import React, { useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../../lib/api';
import { todayInputDate, toYmd } from '../../lib/format';

function makeEmptySizes(product) {
  const map = {};
  (product?.sizes || []).forEach((s) => {
    map[s] = 0;
  });
  return map;
}

function createItemRow(product) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    category: product?.category || '',
    productCode: product?.code || '',
    materialCode: product?.materials?.[0]?.code || '',
    variant: '',
    colorName: '',
    quantity: '24',
    sizeQuantities: makeEmptySizes(product),
    customWidth: '',
    customHeight: '',
    unitPrice: '',
    notes: '',
  };
}

export default function OrderForm({ onCreated, onCancel }) {
  const [products, setProducts] = useState([]);
  const [colors, setColors] = useState([]);
  const [picSuggestions, setPicSuggestions] = useState([]);

  const [customerName, setCustomerName] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [picName, setPicName] = useState('');
  const [deadline, setDeadline] = useState(todayInputDate(14));
  const [downPayment, setDownPayment] = useState('');
  const [totalPayment, setTotalPayment] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      apiFetch('/api/public/catalog'),
      apiFetch('/api/admin/pics').catch(() => ({ data: [] })),
    ])
      .then(([catRes, picRes]) => {
        const list = catRes.products || [];
        setProducts(list);
        setColors(catRes.colors || []);
        setPicSuggestions(picRes.data || []);
        if (list.length > 0) {
          setItems([createItemRow(list[0])]);
        }
      })
      .catch(() => {});
  }, []);

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category).filter(Boolean))),
    [products]
  );

  const updateItem = (idx, patch) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const handleCategoryChange = (idx, newCat) => {
    const list = newCat ? products.filter((p) => p.category === newCat) : products;
    const nextProd = list[0] || products[0];
    updateItem(idx, {
      category: newCat,
      productCode: nextProd?.code || '',
      materialCode: nextProd?.materials?.[0]?.code || '',
      variant: '',
      sizeQuantities: makeEmptySizes(nextProd),
    });
  };

  const handleProductChange = (idx, newCode) => {
    const nextProd = products.find((p) => p.code === newCode);
    updateItem(idx, {
      productCode: newCode,
      materialCode: nextProd?.materials?.[0]?.code || '',
      variant: '',
      sizeQuantities: makeEmptySizes(nextProd),
    });
  };

  const itemStatuses = items.map((it) => {
    const prod = products.find((p) => p.code === it.productCode);
    const sizeMode = prod?.size_mode || 'chart';
    const isChart = sizeMode === 'chart' && (prod?.sizes?.length || 0) > 0;
    const qtyNum = Number(it.quantity);
    const validQty = Number.isInteger(qtyNum) && qtyNum >= 1;

    let totalSizes = 0;
    let sizesValid = true;
    Object.values(it.sizeQuantities || {}).forEach((v) => {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0) sizesValid = false;
      totalSizes += Number.isNaN(n) ? 0 : n;
    });

    if (isChart) {
      if (!validQty || !sizesValid) {
        return { valid: false, label: 'Gunakan bilangan bulat ≥ 0', tone: 'text-danger' };
      }
      if (totalSizes < qtyNum) {
        return { valid: false, label: `Total ${totalSizes} / ${qtyNum} pcs (Kurang ${qtyNum - totalSizes})`, tone: 'text-warning' };
      }
      if (totalSizes > qtyNum) {
        return { valid: false, label: `Total ${totalSizes} / ${qtyNum} pcs (Kelebihan ${totalSizes - qtyNum})`, tone: 'text-danger' };
      }
      return { valid: true, label: `Total ${totalSizes} / ${qtyNum} pcs ✓`, tone: 'text-success' };
    }

    if (sizeMode === 'custom') {
      const w = Number(it.customWidth);
      const h = Number(it.customHeight);
      if (!validQty || !Number.isFinite(w) || w <= 0 || !Number.isFinite(h) || h <= 0) {
        return { valid: false, label: 'Isi lebar, tinggi, dan jumlah > 0', tone: 'text-danger' };
      }
    }

    return { valid: validQty, label: validQty ? `${qtyNum} pcs` : 'Jumlah minimal 1', tone: validQty ? 'text-success' : 'text-danger' };
  });

  const hasInvalidItem = itemStatuses.some((s) => !s.valid);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || hasInvalidItem || items.length === 0) return;

    setError('');
    setSubmitting(true);
    try {
      const payloadItems = items.map((it) => {
        const prod = products.find((p) => p.code === it.productCode);
        const sizeMode = prod?.size_mode || 'chart';
        return {
          product_code: it.productCode,
          material_code: it.materialCode || null,
          variant: it.variant || null,
          color_name: it.colorName || null,
          quantity: Number(it.quantity),
          size_mode: sizeMode,
          sizes: sizeMode === 'chart' ? it.sizeQuantities : null,
          custom_spec:
            sizeMode === 'custom'
              ? { width_cm: Number(it.customWidth), height_cm: Number(it.customHeight) }
              : null,
          unit_price_estimate: it.unitPrice !== '' ? Number(it.unitPrice) : null,
          notes: it.notes.trim() || null,
        };
      });

      await apiFetch('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_contact: customerContact.trim() || null,
          pic_name: picName.trim() || null,
          order_date: toYmd(new Date()),
          deadline: toYmd(deadline),
          down_payment: downPayment !== '' ? Number(downPayment) : null,
          total_payment: totalPayment !== '' ? Number(totalPayment) : null,
          order_summary: notes.trim() || null,
          items: payloadItems,
        }),
      });
      onCreated?.();
    } catch (err) {
      setError(err?.message || 'Gagal menyimpan pesanan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex items-center justify-between border-b border-line pb-3">
        <h3 className="font-display text-2xl uppercase tracking-wide text-text">
          Tambah Pesanan Manual
        </h3>
        {onCancel && (
          <button type="button" onClick={onCancel} aria-label="Tutup modal" className="text-muted hover:text-text">
            ✕
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-danger/40 bg-bg p-3 text-xs text-danger">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-text mb-1">Nama Pemesan *</label>
          <input
            type="text"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Contoh: BEM Teknik / Budi"
            className="w-full px-3.5 py-2 rounded-xl border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-text mb-1">WhatsApp / Kontak</label>
          <input
            type="text"
            value={customerContact}
            onChange={(e) => setCustomerContact(e.target.value)}
            placeholder="081234567890"
            className="w-full px-3.5 py-2 rounded-xl border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
          />
        </div>
        <div>
          <label htmlFor="admin-pic-input" className="block text-xs font-semibold text-text mb-1">
            PIC Penanggung Jawab
          </label>
          <input
            id="admin-pic-input"
            type="text"
            list="pic-suggestions-list"
            value={picName}
            onChange={(e) => setPicName(e.target.value)}
            placeholder="Pilih atau ketik nama PIC"
            className="w-full px-3.5 py-2 rounded-xl border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
          />
          <datalist id="pic-suggestions-list">
            {picSuggestions.map((pic) => (
              <option key={pic} value={pic} />
            ))}
          </datalist>
        </div>
        <div>
          <label className="block text-xs font-semibold text-text mb-1">Deadline Pengambilan *</label>
          <input
            type="date"
            required
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      {/* Daftar Item */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            Daftar Item ({items.length})
          </p>
          <button
            type="button"
            onClick={() => products[0] && setItems((prev) => [...prev, createItemRow(products[0])])}
            className="btn btn-ghost px-3.5 py-1.5 rounded-full text-xs font-semibold"
          >
            + Tambah Item
          </button>
        </div>

        {items.map((it, idx) => {
          const filteredProds = it.category
            ? products.filter((p) => p.category === it.category)
            : products;
          const prod = products.find((p) => p.code === it.productCode);
          const sizeMode = prod?.size_mode || 'chart';
          const status = itemStatuses[idx];

          return (
            <div key={it.id} className="rounded-xl border border-line bg-bg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-accent">Item #{idx + 1}</span>
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="font-mono text-xs text-danger hover:underline cursor-pointer"
                  >
                    Hapus Item
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-muted mb-1">Kategori</label>
                  <select
                    value={it.category}
                    onChange={(e) => handleCategoryChange(idx, e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-xs text-text"
                  >
                    <option value="">Semua Kategori</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Produk *</label>
                  <select
                    value={it.productCode}
                    onChange={(e) => handleProductChange(idx, e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-xs text-text"
                  >
                    {filteredProds.map((p) => (
                      <option key={p.code} value={p.code}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Bahan</label>
                  <select
                    value={it.materialCode}
                    onChange={(e) => updateItem(idx, { materialCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-xs text-text"
                  >
                    <option value="">Tanpa bahan</option>
                    {(prod?.materials || []).map((m) => (
                      <option key={m.code} value={m.code}>{m.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                {(prod?.variants || []).length > 0 && (
                  <div>
                    <label className="block text-xs text-muted mb-1">Varian</label>
                    <select
                      value={it.variant}
                      onChange={(e) => updateItem(idx, { variant: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-xs text-text"
                    >
                      <option value="">Default</option>
                      {prod.variants.map((v) => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="block text-xs text-muted mb-1">Warna</label>
                  <select
                    value={it.colorName}
                    onChange={(e) => updateItem(idx, { colorName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-xs text-text"
                  >
                    <option value="">Pilih warna...</option>
                    {colors.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Jumlah (pcs) *</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={it.quantity}
                    onChange={(e) => updateItem(idx, { quantity: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-xs text-text"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted mb-1">Harga Satuan (Opsional)</label>
                  <input
                    type="number"
                    min="0"
                    value={it.unitPrice}
                    onChange={(e) => updateItem(idx, { unitPrice: e.target.value })}
                    placeholder="Boleh kosong"
                    className="w-full px-3 py-2 rounded-lg border border-line bg-surface text-xs text-text"
                  />
                </div>
              </div>

              {sizeMode === 'chart' && (prod?.sizes || []).length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-xs uppercase text-muted">Rincian Ukuran</span>
                    <span className={`font-mono text-xs font-semibold ${status.tone}`}>
                      {status.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {prod.sizes.map((sz) => (
                      <div key={sz} className="space-y-1">
                        <label className="block font-mono text-xs text-muted">{sz}</label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={it.sizeQuantities[sz] ?? 0}
                          onChange={(e) =>
                            updateItem(idx, {
                              sizeQuantities: {
                                ...it.sizeQuantities,
                                [sz]: e.target.value === '' ? 0 : Number(e.target.value),
                              },
                            })
                          }
                          className="w-full px-2 py-1 rounded-lg border border-line bg-surface text-xs text-text"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {sizeMode === 'custom' && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs text-muted mb-1">Lebar (cm) *</label>
                    <input
                      type="number"
                      min="0.1"
                      step="0.1"
                      value={it.customWidth}
                      onChange={(e) => updateItem(idx, { customWidth: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg border border-line bg-surface text-xs text-text"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-muted mb-1">Tinggi (cm) *</label>
                    <input
                      type="number"
                      min="0.1"
                      step="0.1"
                      value={it.customHeight}
                      onChange={(e) => updateItem(idx, { customHeight: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg border border-line bg-surface text-xs text-text"
                    />
                  </div>
                </div>
              )}

              {sizeMode === 'none' && (
                <p className="text-xs text-muted">Mode ukuran: Jumlah saja ({it.quantity} pcs)</p>
              )}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-text mb-1">DP Masuk (Rp, opsional)</label>
          <input
            type="number"
            min="0"
            value={downPayment}
            onChange={(e) => setDownPayment(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-line bg-bg text-text text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-text mb-1">Total Tagihan (Rp, opsional)</label>
          <input
            type="number"
            min="0"
            value={totalPayment}
            onChange={(e) => setTotalPayment(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-line bg-bg text-text text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-text mb-1">Ringkasan / Catatan Umum</label>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full px-3.5 py-2 rounded-xl border border-line bg-bg text-text text-sm"
        />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn btn-ghost min-h-[44px] px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider">
            Batal
          </button>
        )}
        <button
          type="submit"
          disabled={submitting || hasInvalidItem}
          className="btn btn-primary min-h-[44px] px-6 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
        >
          {submitting ? 'Menyimpan...' : 'Simpan Pesanan'}
        </button>
      </div>
    </form>
  );
}
