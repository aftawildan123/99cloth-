import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';

const SETTING_FIELDS = [
  { key: 'address', label: 'Alamat Cabang Surabaya', type: 'textarea' },
  { key: 'opening_hours', label: 'Jam Operasional', type: 'text' },
  { key: 'whatsapp', label: 'Nomor WhatsApp (628...)', type: 'text' },
  { key: 'email', label: 'Email Cabang Surabaya', type: 'email' },
];

export default function AdminSettings() {
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  const loadSettings = useCallback(() => {
    setLoading(true);
    setError('');
    apiFetch('/api/admin/settings')
      .then((res) => setValues(res.data || res || {}))
      .catch((err) => setError(err?.message || 'Gagal memuat pengaturan situs.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSavedMsg('');
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({ settings: values }),
      });
      setSavedMsg('Perubahan tersimpan.');
    } catch (err) {
      setError(err?.message || 'Gagal menyimpan, coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center font-mono text-xs uppercase tracking-widest text-muted">
        Memuat pengaturan situs...
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl rounded-xl border border-line bg-surface p-6 space-y-5">
      <h2 className="font-display text-2xl uppercase tracking-wide text-text">
        Informasi Cabang Surabaya
      </h2>

      {error && (
        <div role="alert" className="rounded-xl border border-danger/40 bg-bg p-3 text-xs text-danger">
          {error}
        </div>
      )}
      {savedMsg && (
        <div className="rounded-xl border border-success/40 bg-bg p-3 text-xs text-success">
          {savedMsg}
        </div>
      )}

      {SETTING_FIELDS.map((field) => (
        <div key={field.key}>
          <label htmlFor={`set-${field.key}`} className="block text-xs font-semibold text-text mb-1">
            {field.label}
          </label>
          {field.type === 'textarea' ? (
            <textarea
              id={`set-${field.key}`}
              rows={3}
              value={values[field.key] || ''}
              onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
            />
          ) : (
            <input
              id={`set-${field.key}`}
              type={field.type}
              value={values[field.key] || ''}
              onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-bg text-text text-sm focus:outline-none focus:border-accent"
            />
          )}
        </div>
      ))}

      <button
        type="submit"
        disabled={saving}
        className="btn btn-primary min-h-[44px] px-7 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
      >
        {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
      </button>
    </form>
  );
}
