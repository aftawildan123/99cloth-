import React, { useEffect, useMemo, useState } from 'react';
import ColorPickerDropdown from './ColorPickerDropdown';

const CUSTOM_COLOR_VALUE = 'Custom (Sesuai Desain)';

function buildInitialSizes(product, existingSizes = {}) {
  const result = {};
  (product?.sizes || []).forEach((sizeCode) => {
    const val = existingSizes?.[sizeCode];
    result[sizeCode] = Number.isInteger(Number(val)) && Number(val) >= 0 ? Number(val) : 0;
  });
  return result;
}

export default function ProductConfigurator({
  product,
  colors = [],
  initialValue = null,
  submitLabel = 'Pesan Sekarang',
  onSubmit,
  onAskChatbot,
}) {
  const materials = product?.materials || [];
  const variants = product?.variants || [];
  const sizeMode = product?.size_mode || 'chart';
  const sizeList = product?.sizes || [];
  const isChart = sizeMode === 'chart' && sizeList.length > 0;

  const [materialCode, setMaterialCode] = useState(() => initialValue?.materialCode || '');
  const [variant, setVariant] = useState(() => initialValue?.variant || '');
  const [colorSelect, setColorSelect] = useState(() => initialValue?.colorName || '');
  const [quantity, setQuantity] = useState(() => String(initialValue?.quantity ?? 1));
  const [sizeQuantities, setSizeQuantities] = useState(() =>
    buildInitialSizes(product, initialValue?.sizeQuantities)
  );
  const [customWidth, setCustomWidth] = useState(() =>
    initialValue?.customSpec?.width_cm != null ? String(initialValue.customSpec.width_cm) : ''
  );
  const [customHeight, setCustomHeight] = useState(() =>
    initialValue?.customSpec?.height_cm != null ? String(initialValue.customSpec.height_cm) : ''
  );
  const [notes, setNotes] = useState(() => initialValue?.notes || '');
  const [validationErrors, setValidationErrors] = useState([]);

  useEffect(() => {
    if (!initialValue) {
      setMaterialCode('');
      setVariant('');
      setColorSelect('');
      setQuantity(isChart ? '0' : '1');
      setSizeQuantities(buildInitialSizes(product));
      setCustomWidth('');
      setCustomHeight('');
      setNotes('');
      setValidationErrors([]);
    }
  }, [product?.code, isChart]);

  const totalSizeQty = useMemo(
    () => sizeList.reduce((sum, s) => sum + (Number(sizeQuantities[s]) || 0), 0),
    [sizeList, sizeQuantities]
  );

  // Otomatis sesuaikan jumlah pcs saat ukuran diisi
  useEffect(() => {
    if (isChart) {
      setQuantity(String(totalSizeQty));
    }
  }, [isChart, totalSizeQty]);

  const updateSizeStep = (sizeCode, delta) => {
    setSizeQuantities((prev) => {
      const current = Number(prev[sizeCode]) || 0;
      const next = Math.max(0, current + delta);
      return { ...prev, [sizeCode]: next };
    });
  };

  const handleSizeInput = (sizeCode, rawVal) => {
    if (rawVal === '') {
      setSizeQuantities((prev) => ({ ...prev, [sizeCode]: 0 }));
      return;
    }
    const parsed = Number(rawVal);
    if (!Number.isInteger(parsed) || parsed < 0) return;
    setSizeQuantities((prev) => ({ ...prev, [sizeCode]: parsed }));
  };

  const resolvedColorName = colorSelect.trim();

  const handleSubmit = (e) => {
    e.preventDefault();
    const missing = [];

    if (materials.length > 0 && !materialCode) {
      missing.push('pilih bahan');
    }
    if (variants.length > 0 && !variant) {
      missing.push('pilih varian model');
    }
    if (!resolvedColorName) {
      missing.push('pilih warna kain');
    }

    const parsedQty = isChart ? totalSizeQty : Number(quantity);
    if (!Number.isInteger(parsedQty) || parsedQty < 1) {
      missing.push(
        isChart
          ? 'isi minimal 1 pcs pada salah satu ukuran'
          : 'isi jumlah minimal 1 pcs (bilangan bulat)'
      );
    }

    if (sizeMode === 'custom') {
      const w = Number(customWidth);
      const h = Number(customHeight);
      if (!Number.isFinite(w) || w <= 0) {
        missing.push('isi lebar (cm) lebih dari 0');
      }
      if (!Number.isFinite(h) || h <= 0) {
        missing.push('isi tinggi (cm) lebih dari 0');
      }
    }

    if (missing.length > 0) {
      setValidationErrors(missing);
      return;
    }

    setValidationErrors([]);

    const selectedMat = materials.find((m) => m.code === materialCode);
    const cleanedSizes = {};
    if (isChart) {
      sizeList.forEach((s) => {
        const q = Number(sizeQuantities[s]) || 0;
        if (q > 0) cleanedSizes[s] = q;
      });
    }

    onSubmit({
      productCode: product.code,
      productName: product.name,
      category: product.category || '',
      sizeMode,
      materialCode: materials.length > 0 ? materialCode : null,
      materialName: selectedMat?.name || null,
      variant: variants.length > 0 ? variant : null,
      colorName: resolvedColorName || null,
      quantity: parsedQty,
      sizeQuantities: isChart ? cleanedSizes : null,
      customSpec:
        sizeMode === 'custom'
          ? { width_cm: Number(customWidth), height_cm: Number(customHeight) }
          : null,
      notes: notes.trim() || null,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-line bg-surface p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-accent">
            Konfigurasi Pesanan
          </p>
          <p className="text-xs text-muted mt-0.5">Harga dikonfirmasi admin setelah konsultasi</p>
        </div>
      </div>

      {/* Pilihan Bahan */}
      {materials.length > 0 ? (
        <div>
          <label className="block font-mono text-xs uppercase tracking-wider text-muted mb-2">
            Bahan <span className="text-accent">*</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {materials.map((m) => (
              <button
                key={m.code}
                type="button"
                onClick={() => setMaterialCode(m.code)}
                className={`btn min-h-[40px] px-4 py-1.5 rounded-full text-xs font-medium ${
                  materialCode === m.code ? 'btn-primary font-semibold' : 'btn-ghost bg-bg'
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="rounded-lg border border-line bg-bg px-3.5 py-2.5 text-xs text-muted">
          Produk ini tidak memerlukan pemilihan bahan.
        </p>
      )}

      {/* Varian Model */}
      {variants.length > 0 && (
        <div>
          <label className="block font-mono text-xs uppercase tracking-wider text-muted mb-2">
            Varian Model <span className="text-accent">*</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {variants.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVariant(v)}
                className={`btn min-h-[40px] px-4 py-1.5 rounded-full text-xs font-medium ${
                  variant === v ? 'btn-primary font-semibold' : 'btn-ghost bg-bg'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Warna Kain + Pilihan Custom (Sesuai Desain) */}
      <div>
        <label htmlFor="cfg-color" className="block font-mono text-xs uppercase tracking-wider text-muted mb-1.5">
          Warna Kain <span className="text-accent">*</span>
        </label>
        <ColorPickerDropdown
          id="cfg-color"
          value={colorSelect}
          onChange={setColorSelect}
          colors={colors}
          customValue={CUSTOM_COLOR_VALUE}
          customLabel="Custom (Sesuai Desain)"
          surfaceClass="bg-bg"
        />
      </div>

      {/* Ukuran Chart: Total Pcs otomatis menyesuaikan isi ukuran */}
      {isChart ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-line bg-bg px-4 py-3">
            <span className="font-mono text-xs uppercase tracking-wider text-muted">
              Jumlah Pesanan (Otomatis dari Ukuran)
            </span>
            <span className="font-display text-2xl text-accent">{totalSizeQty} pcs</span>
          </div>

          <div className="rounded-xl border border-line p-4 space-y-3 bg-bg">
            <span className="block font-mono text-xs uppercase tracking-wider text-muted">
              Rincian Jumlah per Ukuran
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {sizeList.map((sizeCode) => {
                const val = Number(sizeQuantities[sizeCode]) || 0;
                return (
                  <div
                    key={sizeCode}
                    className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-1.5"
                  >
                    <span className="font-mono text-xs font-bold text-text">{sizeCode}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Kurangi ukuran ${sizeCode}`}
                        onClick={() => updateSizeStep(sizeCode, -1)}
                        className="btn btn-ghost w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        aria-label={`Jumlah ukuran ${sizeCode}`}
                        value={val}
                        onChange={(e) => handleSizeInput(sizeCode, e.target.value)}
                        className="w-14 h-8 rounded-lg border border-line bg-bg text-center text-xs text-text focus:outline-none focus:border-accent"
                      />
                      <button
                        type="button"
                        aria-label={`Tambah ukuran ${sizeCode}`}
                        onClick={() => updateSizeStep(sizeCode, 1)}
                        className="btn btn-ghost w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div>
          <label htmlFor="cfg-qty" className="block font-mono text-xs uppercase tracking-wider text-muted mb-1.5">
            Jumlah Pesanan (pcs) <span className="text-accent">*</span>
          </label>
          <input
            id="cfg-qty"
            type="number"
            min="1"
            step="1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-full sm:w-44 min-h-[44px] rounded-xl border border-line bg-bg px-3.5 text-sm text-text focus:outline-none focus:border-accent"
          />
        </div>
      )}

      {sizeMode === 'custom' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-line bg-bg p-4">
          <div>
            <label htmlFor="cfg-width" className="block font-mono text-xs uppercase tracking-wider text-muted mb-1">
              Lebar (cm) <span className="text-accent">*</span>
            </label>
            <input
              id="cfg-width"
              type="number"
              min="0.1"
              step="0.1"
              placeholder="Contoh: 8.6"
              value={customWidth}
              onChange={(e) => setCustomWidth(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm text-text focus:outline-none focus:border-accent"
            />
          </div>
          <div>
            <label htmlFor="cfg-height" className="block font-mono text-xs uppercase tracking-wider text-muted mb-1">
              Tinggi (cm) <span className="text-accent">*</span>
            </label>
            <input
              id="cfg-height"
              type="number"
              min="0.1"
              step="0.1"
              placeholder="Contoh: 5.4"
              value={customHeight}
              onChange={(e) => setCustomHeight(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-line bg-surface px-3 text-sm text-text focus:outline-none focus:border-accent"
            />
          </div>
        </div>
      )}

      {/* Catatan Produk */}
      <div>
        <label htmlFor="cfg-notes" className="block font-mono text-xs uppercase tracking-wider text-muted mb-1.5">
          Catatan Produk (Opsional)
        </label>
        <textarea
          id="cfg-notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Contoh: Sablon punggung 2 warna, bordir logo di dada kiri..."
          className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-text placeholder:text-muted focus:outline-none focus:border-accent"
        />
      </div>

      {/* Validasi inline */}
      {validationErrors.length > 0 && (
        <div role="alert" className="rounded-xl border border-danger/50 bg-bg p-3.5 text-xs text-danger space-y-1">
          <p className="font-semibold">
            Lengkapi konfigurasi sebelum melanjutkan pemesanan:
          </p>
          <ul className="list-disc list-inside space-y-0.5">
            {validationErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="submit"
          className="btn btn-primary inline-flex items-center justify-center min-h-[44px] px-7 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
        >
          {submitLabel}
        </button>

        {onAskChatbot && (
          <button
            type="button"
            onClick={() => onAskChatbot(product)}
            className="btn btn-ghost inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
          >
            Tanya Chatbot soal produk ini
          </button>
        )}
      </div>
    </form>
  );
}
