import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';

export default function AdminColors() {
  const [colors, setColors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState({ type: '', text: '' });

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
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
      const res = await apiFetch('/api/admin/colors');
      setColors(res.data || []);
    } catch (err) {
      setError(err?.message || 'Gagal memuat daftar warna.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (editing) {
        await apiFetch(`/api/admin/colors/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify({ name: name.trim() }),
        });
      } else {
        await apiFetch('/api/admin/colors', {
          method: 'POST',
          body: JSON.stringify({ name: name.trim() }),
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

  const handleDelete = async (c) => {
    try {
      await apiFetch(`/api/admin/colors/${c.id}`, { method: 'DELETE' });
      await load();
      showToast('ok', `Warna ${c.name} dihapus.`);
    } catch (err) {
      showToast('err', err?.message || 'Gagal menghapus warna.');
    }
  };

  if (loading) {
    return <div className="py-12 text-center font-mono text-xs uppercase tracking-widest text-muted">Memuat daftar warna...</div>;
  }

  if (error) {
    return (
      <div role="alert" className="rounded-xl border border-danger/40 bg-surface p-6 text-center space-y-3">
        <p className="text-sm text-danger">{error}</p>
        <button type="button" onClick={load} className="btn btn-primary px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider">Coba lagi</button>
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
        <p className="font-mono text-xs uppercase tracking-widest text-muted">Total: {colors.length} warna</p>
        <button
          type="button"
          onClick={() => { setEditing(null); setName(''); setFormError(''); setModalOpen(true); }}
          className="btn btn-primary min-h-[44px] px-5 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
        >
          + Tambah Warna
        </button>
      </div>

      {colors.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-10 text-center font-mono text-xs uppercase tracking-widest text-muted">
          Belum ada data warna.
        </div>
      ) : (
        <div className="rounded-xl border border-line bg-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-bg border-b border-line font-mono text-xs uppercase tracking-widest text-muted">
                <tr>
                  <th className="px-4 py-3">Nama Warna</th>
                  <th className="px-4 py-3">Pemakaian</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {colors.map((c) => (
                  <tr key={c.id} className="hover:bg-bg/60">
                    <td className="px-4 py-3 font-medium text-text">{c.name}</td>
                    <td className="px-4 py-3 text-xs text-muted">{c.orders_count} pesanan</td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => { setEditing(c); setName(c.name); setFormError(''); setModalOpen(true); }}
                        className="btn btn-ghost px-3.5 py-1.5 rounded-full font-mono text-xs uppercase tracking-wider"
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c)}
                        className="btn btn-ghost px-3.5 py-1.5 rounded-full font-mono text-xs uppercase tracking-wider text-danger"
                      >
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
        <div role="dialog" aria-modal="true" aria-label={editing ? 'Ubah Warna' : 'Tambah Warna'} className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-bg/60 backdrop-blur-xs" onClick={() => setModalOpen(false)} />
          <form onSubmit={handleSave} className="relative z-10 w-full max-w-md rounded-xl border border-line bg-surface p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="font-display text-2xl uppercase text-text">{editing ? 'Ubah Warna' : 'Tambah Warna'}</h2>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Tutup modal" className="text-muted hover:text-text">✕</button>
            </div>
            {formError && <div role="alert" className="rounded-xl border border-danger/40 bg-bg p-3 text-xs text-danger">{formError}</div>}
            <div>
              <label className="block text-xs font-semibold text-text mb-1">Nama Warna *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Hitam Jet"
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-bg text-text text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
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
