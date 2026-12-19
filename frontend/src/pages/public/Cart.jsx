import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductConfigurator from '../../components/ProductConfigurator';
import { apiFetch } from '../../lib/api';
import { readCart, removeCartItem, updateCartItem } from '../../lib/cart';

function formatSizesSummary(item) {
  if (item.sizeMode === 'chart' && item.sizeQuantities) {
    const entries = Object.entries(item.sizeQuantities).filter(([, qty]) => qty > 0);
    return entries.length > 0 ? entries.map(([k, v]) => `${k}(${v})`).join(', ') : '—';
  }
  if (item.sizeMode === 'custom' && item.customSpec) {
    return `${item.customSpec.width_cm} × ${item.customSpec.height_cm} cm`;
  }
  return 'Tanpa rincian ukuran';
}

export default function Cart() {
  const [items, setItems] = useState(() => readCart());
  const [products, setProducts] = useState([]);
  const [colors, setColors] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [editingItem, setEditingItem] = useState(null);
  const [deletingItem, setDeletingItem] = useState(null);

  const loadCatalog = useCallback(() => {
    setLoadingCatalog(true);
    apiFetch('/api/public/catalog')
      .then((res) => {
        setProducts((res.products || []).filter((p) => p.is_active !== false));
        setColors(res.colors || []);
      })
      .catch(() => {})
      .finally(() => setLoadingCatalog(false));
  }, []);

  useEffect(() => {
    loadCatalog();
    const sync = () => setItems(readCart());
    window.addEventListener('cart:updated', sync);
    return () => window.removeEventListener('cart:updated', sync);
  }, [loadCatalog]);

  const productMap = useMemo(() => {
    const map = new Map();
    products.forEach((p) => map.set(p.code, p));
    return map;
  }, [products]);

  const validatedItems = useMemo(() => {
    if (loadingCatalog) {
      return items.map((item) => ({ item, invalidReasons: [] }));
    }
    return items.map((item) => {
      const reasons = [];
      const prod = productMap.get(item.productCode);
      if (!prod) {
        reasons.push('Produk sudah tidak aktif atau tidak tersedia.');
      } else {
        if ((prod.materials || []).length > 0) {
          const validMat = prod.materials.some((m) => m.code === item.materialCode);
          if (!validMat) reasons.push('Bahan yang dipilih sudah tidak tersedia.');
        }
        if ((prod.variants || []).length > 0 && item.variant) {
          if (!prod.variants.includes(item.variant)) {
            reasons.push('Varian model tidak lagi tersedia.');
          }
        }
      }
      if (item.colorName && colors.length > 0 && !colors.includes(item.colorName)) {
        reasons.push('Warna kain sudah dihapus dari daftar.');
      }
      return { item, product: prod, invalidReasons: reasons };
    });
  }, [items, productMap, colors, loadingCatalog]);

  const hasInvalidItem = validatedItems.some((entry) => entry.invalidReasons.length > 0);
  const totalPcs = items.reduce((sum, it) => sum + (it.quantity || 0), 0);

  const handleSaveEdit = (configured) => {
    if (!editingItem) return;
    const res = updateCartItem(editingItem.id, configured);
    setItems(res.items);
    setEditingItem(null);
  };

  const handleConfirmDelete = () => {
    if (!deletingItem) return;
    const res = removeCartItem(deletingItem.id);
    setItems(res.items);
    setDeletingItem(null);
  };

  return (
    <div className="bg-bg text-text py-12 sm:py-16">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-accent">
            99 CLOTH SURABAYA
          </p>
          <h1 className="mt-2 font-display text-5xl sm:text-6xl uppercase tracking-wide text-text leading-none">
            Keranjang Pesanan
          </h1>
          <p className="mt-2 text-sm text-muted">
            Periksa kembali item pesanan sebelum melanjutkan ke pengajuan checkout. Harga dikonfirmasi admin.
          </p>
        </div>

        {items.length === 0 ? (
          <div className="rounded-xl border border-line bg-surface p-10 text-center space-y-4">
            <p className="font-display text-3xl uppercase text-text">Keranjang Anda Kosong</p>
            <p className="text-sm text-muted max-w-md mx-auto">
              Pilih produk dari katalog dan lengkapi konfigurasi bahan, warna, serta ukuran untuk menambahkannya ke keranjang.
            </p>
            <Link
              to="/katalog"
              className="btn btn-primary inline-flex items-center justify-center min-h-[44px] px-7 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
            >
              Lihat Katalog
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {hasInvalidItem && (
              <div role="alert" className="rounded-xl border border-danger/50 bg-surface p-4 text-xs text-danger">
                Beberapa item di keranjang perlu diperbarui atau dihapus karena produk, bahan, atau warna tidak lagi tersedia sebelum melanjutkan ke checkout.
              </div>
            )}

            <div className="space-y-4">
              {validatedItems.map(({ item, product, invalidReasons }) => (
                <div
                  key={item.id}
                  className={`rounded-xl border bg-surface p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                    invalidReasons.length > 0 ? 'border-danger/60' : 'border-line'
                  }`}
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-2xl uppercase tracking-wide text-text">
                        {item.productName || item.productCode}
                      </h2>
                      <span className="font-mono text-xs font-bold text-accent">
                        {item.quantity} pcs
                      </span>
                    </div>

                    <p className="text-xs text-muted">
                      Bahan: <span className="text-text">{item.materialName || item.materialCode || 'Tanpa bahan'}</span>
                      {item.variant ? (
                        <>
                          {' '}· Varian: <span className="text-text">{item.variant}</span>
                        </>
                      ) : null}
                      {item.colorName ? (
                        <>
                          {' '}· Warna: <span className="text-text">{item.colorName}</span>
                        </>
                      ) : null}
                    </p>

                    <p className="text-xs text-muted">
                      Ukuran: <span className="font-mono text-text">{formatSizesSummary(item)}</span>
                    </p>

                    {item.notes && (
                      <p className="text-xs text-muted">Catatan: {item.notes}</p>
                    )}

                    {invalidReasons.length > 0 && (
                      <ul className="mt-2 list-disc list-inside text-xs text-danger">
                        {invalidReasons.map((r, idx) => (
                          <li key={idx}>{r}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={!product}
                      onClick={() => setEditingItem({ ...item, _product: product })}
                      className="btn btn-ghost min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider"
                    >
                      Ubah
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingItem(item)}
                      className="btn btn-ghost min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider text-danger"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Ringkasan */}
            <div className="rounded-xl border border-line bg-surface p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-widest text-muted">
                  Ringkasan Keranjang
                </p>
                <p className="mt-1 font-display text-2xl uppercase text-text">
                  Total {items.length} produk, {totalPcs} pcs
                </p>
                <p className="text-xs text-muted mt-0.5">Harga dikonfirmasi admin setelah pengajuan</p>
              </div>

              <div className="flex flex-wrap gap-3">
                <Link
                  to="/katalog"
                  className="btn btn-ghost inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
                >
                  Tambah Produk
                </Link>
                {hasInvalidItem ? (
                  <button
                    type="button"
                    disabled
                    className="btn btn-primary min-h-[44px] px-7 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
                  >
                    Lanjut ke Checkout
                  </button>
                ) : (
                  <Link
                    to="/checkout"
                    className="btn btn-primary inline-flex items-center justify-center min-h-[44px] px-7 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
                  >
                    Lanjut ke Checkout
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal Ubah Item */}
      {editingItem && editingItem._product && (
        <div role="dialog" aria-modal="true" aria-label="Ubah Item Keranjang" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-bg/70 backdrop-blur-xs" onClick={() => setEditingItem(null)} />
          <div className="relative z-10 w-full max-w-2xl rounded-xl border border-line bg-surface p-5 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl uppercase text-text">
                Ubah {editingItem._product.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                aria-label="Tutup dialog"
                className="min-w-[40px] min-h-[40px] text-muted hover:text-text"
              >
                ✕
              </button>
            </div>
            <ProductConfigurator
              product={editingItem._product}
              colors={colors}
              initialValue={editingItem}
              submitLabel="Simpan Perubahan"
              onSubmit={handleSaveEdit}
            />
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deletingItem && (
        <div role="dialog" aria-modal="true" aria-label="Konfirmasi Hapus Item" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-bg/70 backdrop-blur-xs" onClick={() => setDeletingItem(null)} />
          <div className="relative z-10 w-full max-w-md rounded-xl border border-line bg-surface p-6 space-y-4">
            <h3 className="font-display text-2xl uppercase text-text">Hapus Item?</h3>
            <p className="text-sm text-muted">
              Yakin ingin menghapus <span className="text-text font-semibold">{deletingItem.productName || deletingItem.productCode}</span> ({deletingItem.quantity} pcs) dari keranjang?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                className="btn btn-ghost min-h-[40px] px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="btn btn-primary min-h-[40px] px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
