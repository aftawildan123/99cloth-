import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetch, apiUpload } from '../../lib/api';

const NEW_CATEGORY_OPTION = '__NEW_CATEGORY__';

export default function AdminProducts() {
  const [products, setProducts] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState({ type: '', text: '' });
  const [selectedCategory, setSelectedCategory] = useState('Semua');

  // Modal tambah/ubah produk
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [categorySelect, setCategorySelect] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [sizeMode, setSizeMode] = useState('chart');
  const [description, setDescription] = useState('');
  const [selectedMaterials, setSelectedMaterials] = useState([]);
  const [variantsText, setVariantsText] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const showToast = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast({ type: '', text: '' }), 3500);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [prodRes, matRes] = await Promise.all([
        apiFetch('/api/admin/products'),
        apiFetch('/api/admin/materials').catch(() => ({ data: [] })),
      ]);
      setProducts(prodRes.data || prodRes || []);
      setMaterials(matRes.data || []);
    } catch (err) {
      setLoadError(err?.message || 'Gagal memuat daftar produk.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const categoryCounts = useMemo(() => {
    const map = new Map();
    products.forEach((p) => {
      const cat = (p.category || '').trim();
      if (cat) {
        map.set(cat, (map.get(cat) || 0) + 1);
      }
    });
    return Array.from(map.entries()).map(([cat, count]) => ({ cat, count }));
  }, [products]);

  const existingCategories = useMemo(
    () => categoryCounts.map((c) => c.cat),
    [categoryCounts]
  );

  const filteredProducts = useMemo(() => {
    if (selectedCategory === 'Semua') return products;
    return products.filter((p) => p.category === selectedCategory);
  }, [products, selectedCategory]);

  const openCreateModal = () => {
    setEditingProduct(null);
    setCode('');
    setName('');
    setCategorySelect(existingCategories[0] || NEW_CATEGORY_OPTION);
    setNewCategory('');
    setSizeMode('chart');
    setDescription('');
    setSelectedMaterials([]);
    setVariantsText('');
    setImageFile(null);
    setIsActive(true);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setCode(product.code || '');
    setName(product.name || '');
    setCategorySelect(product.category || existingCategories[0] || NEW_CATEGORY_OPTION);
    setNewCategory('');
    setSizeMode(product.size_mode || 'chart');
    setDescription(product.description || '');
    setSelectedMaterials((product.materials || []).map((m) => m.code));
    setVariantsText((product.variants || []).join(', '));
    setImageFile(null);
    setIsActive(product.is_active !== false);
    setFormError('');
    setModalOpen(true);
  };

  const toggleMaterial = (matCode) => {
    setSelectedMaterials((prev) =>
      prev.includes(matCode) ? prev.filter((c) => c !== matCode) : [...prev, matCode]
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    let finalCategory = categorySelect;
    if (categorySelect === NEW_CATEGORY_OPTION) {
      const trimmed = newCategory.trim();
      if (!trimmed) {
        setFormError('Nama kategori baru tidak boleh kosong.');
        return;
      }
      if (trimmed.length > 100) {
        setFormError('Nama kategori maksimal 100 karakter.');
        return;
      }
      const duplicate = existingCategories.some(
        (c) => c.toLowerCase() === trimmed.toLowerCase()
      );
      if (duplicate) {
        setFormError('Kategori tersebut sudah ada. Pilih dari daftar yang tersedia.');
        return;
      }
      finalCategory = trimmed;
    }

    if (imageFile && imageFile.size > 5 * 1024 * 1024) {
      setFormError('Ukuran gambar maksimal 5 MB.');
      return;
    }

    const variantsList = variantsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      const fd = new FormData();
      if (editingProduct) {
        fd.append('_method', 'PUT');
      } else {
        fd.append('code', code.trim().toUpperCase());
      }
      fd.append('name', name.trim());
      fd.append('category', finalCategory);
      fd.append('size_mode', sizeMode);
      fd.append('description', description.trim());
      fd.append('is_active', isActive ? '1' : '0');

      selectedMaterials.forEach((mc) => fd.append('material_codes[]', mc));
      variantsList.forEach((v) => fd.append('variants[]', v));
      if (imageFile) {
        fd.append('image', imageFile);
      }

      const endpoint = editingProduct
        ? `/api/admin/products/${editingProduct.id}`
        : '/api/admin/products';

      await apiUpload(endpoint, fd);

      setModalOpen(false);
      await load();
      showToast('ok', 'Perubahan tersimpan.');
    } catch (err) {
      setFormError(err?.message || 'Gagal menyimpan, coba lagi.');
      showToast('err', 'Gagal menyimpan, coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleActive = async (id) => {
    try {
      await apiFetch(`/api/admin/products/${id}/toggle`, { method: 'PATCH' });
      await load();
      showToast('ok', 'Perubahan tersimpan.');
    } catch {
      showToast('err', 'Gagal menyimpan, coba lagi.');
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center font-mono text-xs uppercase tracking-widest text-muted">
        Memuat daftar produk...
      </div>
    );
  }

  if (loadError) {
    return (
      <div role="alert" className="rounded-xl border border-danger/40 bg-surface p-6 text-center space-y-3">
        <p className="text-sm text-danger">{loadError}</p>
        <button type="button" onClick={load} className="btn btn-primary px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider">
          Coba lagi
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toast.text && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            toast.type === 'err'
              ? 'border-danger/50 bg-surface text-danger'
              : 'border-success/50 bg-surface text-success'
          }`}
        >
          {toast.text}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('Semua')}
            className={`btn min-h-[40px] px-4 rounded-full font-mono text-xs uppercase tracking-wider ${
              selectedCategory === 'Semua' ? 'btn-primary font-bold' : 'btn-ghost bg-surface'
            }`}
          >
            Semua ({products.length})
          </button>
          {categoryCounts.map(({ cat, count }) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`btn min-h-[40px] px-4 rounded-full font-mono text-xs uppercase tracking-wider ${
                selectedCategory === cat ? 'btn-primary font-bold' : 'btn-ghost bg-surface'
              }`}
            >
              {cat} ({count})
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="btn btn-primary min-h-[44px] px-5 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider shrink-0"
        >
          + Tambah Produk
        </button>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-10 text-center font-mono text-xs uppercase tracking-widest text-muted">
          Belum ada produk pada kategori ini.
        </div>
      ) : (
        <div className="rounded-xl border border-line bg-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-bg border-b border-line font-mono text-xs uppercase tracking-widest text-muted">
                <tr>
                  <th className="px-4 py-3">Kode</th>
                  <th className="px-4 py-3">Nama Produk</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Bahan &amp; Varian</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-bg/60 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-text">{p.code}</td>
                    <td className="px-4 py-3 font-medium text-text">{p.name}</td>
                    <td className="px-4 py-3 text-muted">{p.category}</td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {(p.materials || []).length} bahan · {(p.variants || []).length} varian
                    </td>
                    <td className="px-4 py-3 font-mono text-xs uppercase text-muted">{p.size_mode}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold border ${
                          p.is_active
                            ? 'bg-success/20 text-success border-success/40'
                            : 'bg-bg text-muted border-line'
                        }`}
                      >
                        {p.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        className="btn btn-ghost px-3.5 py-1.5 rounded-full font-mono text-xs uppercase tracking-wider"
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleActive(p.id)}
                        className="btn btn-ghost px-3.5 py-1.5 rounded-full font-mono text-xs uppercase tracking-wider"
                      >
                        {p.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingProduct ? 'Ubah Produk' : 'Tambah Produk'}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div className="fixed inset-0 bg-bg/60 backdrop-blur-xs" onClick={() => setModalOpen(false)} />
          <div className="relative z-10 w-full max-w-2xl rounded-xl border border-line bg-surface p-6 max-h-[90vh] overflow-y-auto shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="font-display text-2xl uppercase tracking-wide text-text">
                {editingProduct ? `Ubah Produk: ${editingProduct.name}` : 'Tambah Produk Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-muted hover:text-text"
              >
                ✕
              </button>
            </div>

            {formError && (
              <div role="alert" className="rounded-xl border border-danger/40 bg-bg p-3 text-xs text-danger">
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-text mb-1">
                    Kode Produk {editingProduct ? '(Terkunci)' : '*'}
                  </label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingProduct)}
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="Contoh: HOODIE"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-bg text-text font-mono text-sm uppercase disabled:opacity-60 focus:outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text mb-1">Nama Produk *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Hoodie"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-text mb-1">Kategori *</label>
                  <select
                    value={categorySelect}
                    onChange={(e) => setCategorySelect(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
                  >
                    {existingCategories.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                    <option value={NEW_CATEGORY_OPTION}>+ Kategori baru…</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text mb-1">Mode Ukuran *</label>
                  <select
                    value={sizeMode}
                    onChange={(e) => setSizeMode(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
                  >
                    <option value="chart">Size Chart (chart)</option>
                    <option value="custom">Ukuran Custom (custom)</option>
                    <option value="none">Tanpa Ukuran (none)</option>
                  </select>
                </div>
              </div>

              {categorySelect === NEW_CATEGORY_OPTION && (
                <div>
                  <label className="block text-xs font-semibold text-text mb-1">Nama Kategori Baru *</label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="Contoh: Outerwear"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-text mb-1">
                  Varian Model (pisahkan dengan koma, opsional)
                </label>
                <input
                  type="text"
                  value={variantsText}
                  onChange={(e) => setVariantsText(e.target.value)}
                  placeholder="Contoh: Reguler, Lengan Panjang, Semi Jaket"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
                />
              </div>

              {materials.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-text mb-1.5">
                    Pilihan Bahan yang Berlaku
                  </label>
                  <div className="flex flex-wrap gap-2 rounded-xl border border-line bg-bg p-3">
                    {materials.map((m) => (
                      <label key={m.code} className="inline-flex items-center gap-1.5 text-xs text-text cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedMaterials.includes(m.code)}
                          onChange={() => toggleMaterial(m.code)}
                          className="accent-accent"
                        />
                        <span>{m.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-text mb-1">
                  Foto Produk (JPG/PNG/WEBP, maks 5 MB)
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-muted file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-bg file:text-text file:font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-text mb-1">Deskripsi (Opsional)</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-text cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="accent-accent"
                />
                <span>Aktif (tampilkan di katalog publik)</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn btn-ghost min-h-[40px] px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn-primary min-h-[40px] px-6 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
