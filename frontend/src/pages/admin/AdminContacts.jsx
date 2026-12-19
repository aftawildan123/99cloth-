import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';
import { formatDate } from '../../lib/format';

export default function AdminContacts() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMessages = useCallback(() => {
    setLoading(true);
    setError('');
    apiFetch('/api/admin/contacts')
      .then((res) => setMessages(res.data || []))
      .catch((err) => setError(err?.message || 'Gagal memuat pesan masuk.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const handleMarkRead = async (id) => {
    try {
      await apiFetch(`/api/admin/contacts/${id}/read`, { method: 'PATCH' });
      loadMessages();
    } catch (err) {
      setError(err?.message || 'Gagal menandai pesan.');
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiFetch(`/api/admin/contacts/${id}`, { method: 'DELETE' });
      loadMessages();
    } catch (err) {
      setError(err?.message || 'Gagal menghapus pesan.');
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center font-mono text-xs uppercase tracking-widest text-muted">
        Memuat pesan masuk...
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="rounded-xl border border-danger/40 bg-surface p-6 text-center space-y-3">
        <p className="text-sm text-danger">{error}</p>
        <button type="button" onClick={loadMessages} className="btn btn-primary px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider">
          Coba lagi
        </button>
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="rounded-xl border border-line bg-surface p-10 text-center font-mono text-xs uppercase tracking-widest text-muted">
        Belum ada pesan masuk dari formulir kontak.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {messages.map((m) => (
        <div
          key={m.id}
          className={`rounded-xl border bg-surface p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
            m.is_read ? 'border-line' : 'border-accent'
          }`}
        >
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold text-text">{m.name}</p>
              {!m.is_read && (
                <span className="px-2 py-0.5 rounded-full bg-accent text-accent-ink font-mono text-xs font-bold uppercase">
                  Baru
                </span>
              )}
            </div>
            <p className="font-mono text-xs text-muted">{m.contact} · {formatDate(m.created_at)}</p>
            {m.message && <p className="text-sm text-text pt-1 whitespace-pre-line">{m.message}</p>}
          </div>

          <div className="flex gap-2 shrink-0">
            {!m.is_read && (
              <button
                type="button"
                onClick={() => handleMarkRead(m.id)}
                className="btn btn-ghost min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold"
              >
                Tandai Dibaca
              </button>
            )}
            <button
              type="button"
              onClick={() => handleDelete(m.id)}
              className="btn btn-ghost min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold text-danger"
            >
              Hapus
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
