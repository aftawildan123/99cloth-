import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StatsCard from '../../components/admin/StatsCard';
import { apiFetch } from '../../lib/api';

export default function AdminChatbot() {
  const [health, setHealth] = useState('checking');
  const [summary, setSummary] = useState({ sessions_today: 0, drafts_created: 0, total_sessions: 0 });
  const [sessions, setSessions] = useState([]);
  const [dateFilter, setDateFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedSession, setSelectedSession] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = dateFilter ? `?date=${encodeURIComponent(dateFilter)}` : '';
      const res = await apiFetch(`/api/admin/chat/sessions${qs}`);
      setSummary(res.summary || { sessions_today: 0, drafts_created: 0, total_sessions: 0 });
      setSessions(res.data || []);
    } catch (err) {
      setError(err?.message || 'Gagal memuat riwayat percakapan chatbot.');
    } finally {
      setLoading(false);
    }
  }, [dateFilter]);

  useEffect(() => {
    apiFetch('/api/chat/health')
      .then(() => setHealth('active'))
      .catch(() => setHealth('inactive'));
    loadSessions();
  }, [loadSessions]);

  const openSessionDetail = async (sessionId) => {
    setLoadingDetail(true);
    try {
      const res = await apiFetch(`/api/admin/chat/sessions/${encodeURIComponent(sessionId)}`);
      setSelectedSession(res);
    } catch {
      // ignore
    } finally {
      setLoadingDetail(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border font-mono text-xs uppercase tracking-wider ${
              health === 'active'
                ? 'border-success/40 bg-surface text-success'
                : health === 'inactive'
                  ? 'border-danger/40 bg-surface text-danger'
                  : 'border-line bg-surface text-muted'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${health === 'active' ? 'bg-success' : health === 'inactive' ? 'bg-danger' : 'bg-muted'}`} />
            Status Chatbot: {health === 'active' ? 'Aktif' : health === 'inactive' ? 'Tidak aktif' : 'Memeriksa...'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            aria-label="Filter tanggal percakapan"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="min-h-[42px] rounded-full border border-line bg-surface px-4 text-xs text-text"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="btn btn-ghost min-h-[42px] px-4 rounded-full text-xs font-semibold"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatsCard label="Sesi Hari Ini" value={summary.sessions_today} />
        <StatsCard label="Draf Dibuat" value={summary.drafts_created} accent="text-accent" />
      </div>

      {loading ? (
        <div className="py-12 text-center font-mono text-xs uppercase tracking-widest text-muted">
          Memuat riwayat percakapan...
        </div>
      ) : error ? (
        <div role="alert" className="rounded-xl border border-danger/40 bg-surface p-6 text-center space-y-3">
          <p className="text-sm text-danger">{error}</p>
          <button type="button" onClick={loadSessions} className="btn btn-primary px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider">
            Coba lagi
          </button>
        </div>
      ) : sessions.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-10 text-center font-mono text-xs uppercase tracking-widest text-muted">
          Belum ada riwayat percakapan chatbot.
        </div>
      ) : (
        <div className="rounded-xl border border-line bg-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-bg border-b border-line font-mono text-xs uppercase tracking-widest text-muted">
                <tr>
                  <th className="px-4 py-3">Pelanggan / Pengunjung</th>
                  <th className="px-4 py-3">Hasil</th>
                  <th className="px-4 py-3">Pesan Terakhir</th>
                  <th className="px-4 py-3">Waktu (WIB)</th>
                  <th className="px-4 py-3 text-right">Pesanan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sessions.map((s) => (
                  <tr
                    key={s.session_id}
                    onClick={() => openSessionDetail(s.session_id)}
                    className="hover:bg-bg/60 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3 font-medium text-text">{s.display_name}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                          s.order_id
                            ? 'bg-accent/20 text-accent border-accent/40'
                            : 'bg-bg text-muted border-line'
                        }`}
                      >
                        {s.outcome_label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted max-w-xs truncate">{s.last_message}</td>
                    <td className="px-4 py-3 font-mono text-xs text-muted whitespace-nowrap">{s.last_time_wib}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      {s.order_id ? (
                        <Link
                          to={`/admin/pesanan/${s.order_id}`}
                          className="font-mono text-xs text-accent hover:underline"
                        >
                          {s.order_code} ↗
                        </Link>
                      ) : (
                        <span className="text-xs text-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(selectedSession || loadingDetail) && (
        <div role="dialog" aria-modal="true" aria-label="Detail Percakapan Chatbot" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-bg/70 backdrop-blur-xs" onClick={() => setSelectedSession(null)} />
          <div className="relative z-10 w-full max-w-2xl rounded-xl border border-line bg-surface p-6 max-h-[85vh] flex flex-col space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h2 className="font-display text-2xl uppercase text-text">
                  Percakapan Chatbot
                </h2>
                {selectedSession?.order && (
                  <Link
                    to={`/admin/pesanan/${selectedSession.order.id}`}
                    className="font-mono text-xs text-accent hover:underline"
                  >
                    Pesanan: {selectedSession.order.order_code} ({selectedSession.order.customer_name}) ↗
                  </Link>
                )}
              </div>
              <button type="button" onClick={() => setSelectedSession(null)} aria-label="Tutup dialog" className="text-muted hover:text-text">
                ✕
              </button>
            </div>

            {loadingDetail ? (
              <div className="py-8 text-center font-mono text-xs text-muted">Memuat percakapan...</div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {(selectedSession?.messages || []).map((m) => (
                  <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[82%] rounded-xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                        m.role === 'user'
                          ? 'bg-accent text-accent-ink font-medium'
                          : 'bg-bg border border-line text-text'
                      }`}
                    >
                      <p className="font-mono text-xs uppercase opacity-70 mb-1">
                        {m.role === 'user' ? 'Pelanggan' : 'Chatbot'} · {m.time_wib}
                      </p>
                      {m.message}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
