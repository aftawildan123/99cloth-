import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';

export default function AdminSizes() {
  const [products, setProducts] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/admin/products');
      const list = (res.data || []).filter((p) => p.size_mode === 'chart');
      setProducts(list);
      if (list.length > 0) {
        const target = list.find((p) => String(p.id) === String(selectedId)) || list[0];
        setSelectedId(String(target.id));
        setRows(
          (target.size_charts || []).map((sc, i) => ({
            size_code: sc.size_code,
            width_cm: sc.width_cm ?? '',
            length_cm: sc.length_cm ?? '',
            sort_order: sc.sort_order ?? i + 1,
          }))
        );
      }
    } catch (err) {
      setError(err?.message || 'Gagal memuat size chart.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSelectProduct = (pid) => {
    setSelectedId(pid);
    setMsg('');
    const target = products.find((p) => String(p.id) === String(pid));
    setRows(
      (target?.size_charts || []).map((sc, i) => ({
        size_code: sc.size_code,
        width_cm: sc.width_cm ?? '',
        length_cm: sc.length_cm ?? '',
        sort_order: sc.sort_order ?? i + 1,
      }))
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selectedId) return;
    setSaving(true);
    setError('');
    setMsg('');
    try {
      await apiFetch(`/api/admin/products/${selectedId}/sizes`, {
        method: 'PUT',
        body: JSON.stringify({
          sizes: rows.map((r, i) => ({
            size_code: String(r.size_code || '').trim().toUpperCase(),
            width_cm: r.width_cm !== '' ? Number(r.width_cm) : null,
            length_cm: r.length_cm !== '' ? Number(r.length_cm) : null,
            sort_order: Number(r.sort_order) || i + 1,
          })),
        }),
      });
      setMsg('Perubahan tersimpan.');
      await load();
    } catch (err) {
      setError(err?.message || 'Gagal menyimpan, coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="py-12 text-center font-mono text-xs uppercase tracking-widest text-muted">Memuat master ukuran...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-line bg-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1 max-w-sm">
          <label htmlFor="sz-product" className="block font-mono text-xs uppercase tracking-widest text-muted mb-1">
            Pilih Produk (Mode Chart)
          </label>
          <select
            id="sz-product"
            value={selectedId}
            onChange={(e) => handleSelectProduct(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-line bg-bg px-3.5 text-sm text-text"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({p.code})</option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setRows((prev) => [...prev, { size_code: '', width_cm: '', length_cm: '', sort_order: prev.length + 1 }])}
          className="btn btn-ghost min-h-[44px] px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
        >
          + Tambah Baris Ukuran
        </button>
      </div>

      {error && <div role="alert" className="rounded-xl border border-danger/40 bg-surface p-3 text-xs text-danger">{error}</div>}
      {msg && <div className="rounded-xl border border-success/40 bg-surface p-3 text-xs text-success">{msg}</div>}

      <form onSubmit={handleSave} className="rounded-xl border border-line bg-surface p-5 space-y-4">
        {rows.length === 0 ? (
          <p className="py-6 text-center font-mono text-xs uppercase tracking-widest text-muted">
            Belum ada baris ukuran untuk produk ini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-line font-mono text-xs uppercase tracking-widest text-muted">
                <tr>
                  <th className="py-2 pr-3">Kode Ukuran</th>
                  <th className="py-2 pr-3">Lebar (cm)</th>
                  <th className="py-2 pr-3">Panjang (cm)</th>
                  <th className="py-2 pr-3">Urutan</th>
                  <th className="py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r, idx) => (
                  <tr key={idx}>
                    <td className="py-2 pr-3">
                      <input
                        type="text"
                        required
                        value={r.size_code}
                        onChange={(e) => setRows((prev) => prev.map((it, i) => (i === idx ? { ...it, size_code: e.target.value.toUpperCase() } : it)))}
                        placeholder="S / M / L"
                        className="w-24 px-3 py-1.5 rounded-lg border border-line bg-bg text-xs font-mono text-text"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        step="0.1"
                        value={r.width_cm}
                        onChange={(e) => setRows((prev) => prev.map((it, i) => (i === idx ? { ...it, width_cm: e.target.value } : it)))}
                        className="w-24 px-3 py-1.5 rounded-lg border border-line bg-bg text-xs text-text"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        step="0.1"
                        value={r.length_cm}
                        onChange={(e) => setRows((prev) => prev.map((it, i) => (i === idx ? { ...it, length_cm: e.target.value } : it)))}
                        className="w-24 px-3 py-1.5 rounded-lg border border-line bg-bg text-xs text-text"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min="1"
                        value={r.sort_order}
                        onChange={(e) => setRows((prev) => prev.map((it, i) => (i === idx ? { ...it, sort_order: e.target.value } : it)))}
                        className="w-20 px-3 py-1.5 rounded-lg border border-line bg-bg text-xs text-text"
                      />
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                        className="font-mono text-xs text-danger hover:underline cursor-pointer"
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="btn btn-primary min-h-[44px] px-7 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
          >
            {saving ? 'Menyimpan...' : 'Simpan Size Chart'}
          </button>
        </div>
      </form>
    </div>
  );
}
