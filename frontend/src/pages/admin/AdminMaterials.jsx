import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';

export default function AdminMaterials() {
  const [materials, setMaterials] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState({ type: '', text: '' });

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [productIds, setProductIds] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const showToast = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast({ type: '', text: '' }), 3500);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [matRes, prodRes] = await Promise.all([
        apiFetch('/api/admin/materials'),
        apiFetch('/api/admin/products'),
      ]);
      setMaterials(matRes.data || []);
      setProducts(prodRes.data || []);
    } catch (err) {
      setError(err?.message || 'Gagal memuat daftar bahan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setName('');
    setProductIds([]);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (m) => {
    setEditing(m);
    setCode(m.code);
    setName(m.name);
    setProductIds(m.product_ids || []);
    setFormError('');
    setModalOpen(true);
  };

  const toggleProduct = (pid) => {
    setProductIds((prev) => (prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (editing) {
        await apiFetch(`/api/admin/materials/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify({ name: name.trim(), product_ids: productIds }),
        });
      } else {
        await apiFetch('/api/admin/materials', {
          method: 'POST',
          body: JSON.stringify({
            code: code.trim().toUpperCase(),
            name: name.trim(),
            product_ids: productIds,
          }),
        });
      }
      setModalOpen(false);
      await load();
      showToast('ok', 'Perubahan tersimpan.');
    } catch (err) {
      setFormError(err?.message || 'Gagal menyimpan, coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (m) => {
    try {
      await apiFetch(`/api/admin/materials/${m.id}`, { method: 'DELETE' });
      await load();
      showToast('ok', `Bahan ${m.name} dihapus.`);
    } catch (err) {
      showToast('err', err?.message || 'Gagal menghapus bahan.');
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center font-mono text-xs uppercase tracking-widest text-muted">
        Memuat daftar bahan...
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="rounded-xl border border-danger/40 bg-surface p-6 text-center space-y-3">
        <p className="text-sm text-danger">{error}</p>
        <button type="button" onClick={load} className="btn btn-primary px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider">
          Coba lagi
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toast.text && (
        <div role="status" className={`rounded-xl border px-4 py-3 text-xs font-medium ${toast.type === 'err' ? 'border-danger/50 bg-surface text-danger' : 'border-success/50 bg-surface text-success'}`}>
          {toast.text}
        </div>
      )}

      <div className="flex items-center justify-between gap-4">
        <p className="font-mono text-xs uppercase tracking-widest text-muted">
          Total: {materials.length} bahan
        </p>
        <button type="button" onClick={openCreate} className="btn btn-primary min-h-[44px] px-5 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider">
          + Tambah Bahan
        </button>
      </div>

      {materials.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-10 text-center font-mono text-xs uppercase tracking-widest text-muted">
          Belum ada data bahan.
        </div>
      ) : (
        <div className="rounded-xl border border-line bg-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-bg border-b border-line font-mono text-xs uppercase tracking-widest text-muted">
                <tr>
                  <th className="px-4 py-3">Kode</th>
                  <th className="px-4 py-3">Nama Bahan</th>
                  <th className="px-4 py-3">Pemakaian</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {materials.map((m) => (
                  <tr key={m.id} className="hover:bg-bg/60">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-text">{m.code}</td>
                    <td className="px-4 py-3 font-medium text-text">{m.name}</td>
                    <td className="px-4 py-3 text-xs text-muted">Dipakai di {m.products_count} produk</td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      <button type="button" onClick={() => openEdit(m)} className="btn btn-ghost px-3.5 py-1.5 rounded-full font-mono text-xs uppercase tracking-wider">
                        Ubah
                      </button>
                      <button type="button" onClick={() => handleDelete(m)} className="btn btn-ghost px-3.5 py-1.5 rounded-full font-mono text-xs uppercase tracking-wider text-danger">
                        Hapus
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
        <div role="dialog" aria-modal="true" aria-label={editing ? 'Ubah Bahan' : 'Tambah Bahan'} className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-bg/60 backdrop-blur-xs" onClick={() => setModalOpen(false)} />
          <form onSubmit={handleSave} className="relative z-10 w-full max-w-lg rounded-xl border border-line bg-surface p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="font-display text-2xl uppercase text-text">
                {editing ? 'Ubah Bahan' : 'Tambah Bahan'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Tutup modal" className="text-muted hover:text-text">✕</button>
            </div>

            {formError && <div role="alert" className="rounded-xl border border-danger/40 bg-bg p-3 text-xs text-danger">{formError}</div>}

            <div>
              <label className="block text-xs font-semibold text-text mb-1">
                Kode Bahan (Huruf besar/angka/garis bawah) {editing ? '(Terkunci)' : '*'}
              </label>
              <input
                type="text"
                required
                disabled={Boolean(editing)}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ''))}
                placeholder="Contoh: COTTON_COMBED"
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-bg text-text font-mono text-sm disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-text mb-1">Nama Bahan *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Cotton Combed 30s"
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-bg text-text text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-text mb-1.5">Produk yang Memakai Bahan Ini</label>
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-bg p-3 max-h-48 overflow-y-auto">
                {products.map((p) => (
                  <label key={p.id} className="flex items-center gap-2 text-xs text-text cursor-pointer">
                    <input
                      type="checkbox"
                      checked={productIds.includes(p.id)}
                      onChange={() => toggleProduct(p.id)}
                      className="accent-accent"
                    />
                    <span>{p.name}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="btn btn-ghost min-h-[40px] px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider">Batal</button>
              <button type="submit" disabled={submitting} className="btn btn-primary min-h-[40px] px-6 py-2 rounded-full text-xs font-semibold uppercase tracking-wider">
                {submitting ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
