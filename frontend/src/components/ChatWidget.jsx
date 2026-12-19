import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/api';

const SESSION_KEY = '99cloth_chat_session';

const QUICK_CHIPS = [
  { label: 'Seragam PDH & Almamater', text: 'Saya ingin tanya tentang Seragam PDH dan Almamater' },
  { label: 'Jersey & Kaos', text: 'Saya ingin pesan Jersey atau Kaos custom' },
];

const INITIAL_BOT_MESSAGE = {
  role: 'bot',
  text: 'Halo! Ada yang bisa dibantu seputar pemesanan seragam atau produk 99 Cloth Surabaya?',
};

function generateClientSessionId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `web-${crypto.randomUUID()}`;
  }
  return `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function getStoredSessionId() {
  let id = sessionStorage.getItem(SESSION_KEY);
  if (!id) {
    id = generateClientSessionId();
    sessionStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

function formatYmdLabel(ymd) {
  if (!ymd || !/^\d{8}$/.test(String(ymd))) return ymd || '—';
  const s = String(ymd);
  return `${s.slice(6, 8)}/${s.slice(4, 6)}/${s.slice(0, 4)}`;
}

function resolveHandoff(res) {
  if (res?.handoff?.url) {
    return {
      label: res.handoff.label || 'Lanjut ke WhatsApp Admin',
      url: res.handoff.url,
      reason: res.handoff.reason || '',
    };
  }
  const waUrl = res?.handoff_links?.whatsapp;
  if (waUrl) {
    return {
      label: 'Lanjut ke WhatsApp Admin',
      url: waUrl,
      reason: '',
    };
  }
  return null;
}

export default function ChatWidget({ whatsapp = '' }) {
  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState(() => getStoredSessionId());
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [offlineFallback, setOfflineFallback] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [messages, setMessages] = useState([INITIAL_BOT_MESSAGE]);
  const [draft, setDraft] = useState(null);
  const [readyToSubmit, setReadyToSubmit] = useState(false);
  const [savedOrder, setSavedOrder] = useState(null);
  const [handoff, setHandoff] = useState(null);
  const [pendingRetry, setPendingRetry] = useState(null);
  const [lastFailedText, setLastFailedText] = useState('');

  const historyLoadedRef = useRef(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const cleanWa = String(whatsapp || '').replace(/[^0-9]/g, '');

  useEffect(() => {
    const onOpenChat = (e) => {
      setOpen(true);
      const prompt = e?.detail?.prompt;
      if (prompt) {
        setInput(String(prompt));
      }
    };
    window.addEventListener('chatbot:open', onOpenChat);
    return () => window.removeEventListener('chatbot:open', onOpenChat);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, readyToSubmit, savedOrder, pendingRetry, errorText]);

  useEffect(() => {
    if (open && !loading) {
      inputRef.current?.focus();
    }
  }, [open, loading]);

  useEffect(() => {
    if (!open || historyLoadedRef.current) return;
    historyLoadedRef.current = true;

    apiFetch(`/api/chat/history?session_id=${encodeURIComponent(sessionId)}`)
      .then((res) => {
        if (Array.isArray(res?.messages) && res.messages.length > 0) {
          setMessages(res.messages);
        }
        if (res?.saved_order) {
          setSavedOrder(res.saved_order);
        }
      })
      .catch(async (err) => {
        if (err?.status === 403) {
          await handleNewConversation();
        }
      });
  }, [open, sessionId]);

  const handleNewConversation = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await apiFetch('/api/chat/new', { method: 'POST' });
      const nextId = res?.session_id || generateClientSessionId();
      sessionStorage.setItem(SESSION_KEY, nextId);
      setSessionId(nextId);
    } catch {
      const nextId = generateClientSessionId();
      sessionStorage.setItem(SESSION_KEY, nextId);
      setSessionId(nextId);
    } finally {
      historyLoadedRef.current = true;
      setMessages([INITIAL_BOT_MESSAGE]);
      setDraft(null);
      setReadyToSubmit(false);
      setSavedOrder(null);
      setHandoff(null);
      setPendingRetry(null);
      setLastFailedText('');
      setOfflineFallback(false);
      setErrorText('');
      setInput('');
      setLoading(false);
    }
  };

  const dispatchMessage = async (textToSend) => {
    const trimmed = String(textToSend || '').trim();
    if (!trimmed || loading) return;

    setOfflineFallback(false);
    setErrorText('');
    setLastFailedText('');
    setPendingRetry(null);
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setLoading(true);

    try {
      const res = await apiFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          session_id: sessionId,
          text: trimmed,
        }),
      });

      setMessages((prev) => [
        ...prev,
        { role: 'bot', text: res.reply || 'Terima kasih, pesan Anda sudah diterima.' },
      ]);
      setDraft(res.draft || null);
      setReadyToSubmit(Boolean(res.ready_to_submit));

      if (res.saved_order) {
        setSavedOrder(res.saved_order);
        setReadyToSubmit(false);
        const resolvedHandoff = resolveHandoff(res);
        if (resolvedHandoff) setHandoff(resolvedHandoff);
      } else if (res.order && res.synced_order_id) {
        setSavedOrder(res.order);
        setReadyToSubmit(false);
        const resolvedHandoff = resolveHandoff(res);
        if (resolvedHandoff) setHandoff(resolvedHandoff);
      }
    } catch (err) {
      if (err?.status === 500 && err?.data?.code === 'ORDER_PERSISTENCE_FAILED' && err?.data?.pending_order) {
        if (err.data.reply) {
          setMessages((prev) => [...prev, { role: 'bot', text: err.data.reply }]);
        }
        setPendingRetry({
          order: err.data.pending_order,
          handoff: err.data.handoff || null,
          handoff_links: err.data.handoff_links || null,
        });
        setErrorText(
          err.data.message || 'Pesanan sudah dikonfirmasi, tetapi gagal disimpan ke sistem. Silakan coba simpan ulang.'
        );
      } else if (err?.status === 403) {
        setErrorText('Sesi percakapan tidak valid. Silakan mulai percakapan baru.');
      } else {
        setOfflineFallback(true);
        setLastFailedText(trimmed);
        setErrorText(err?.message || 'Layanan asisten AI sedang mengalami gangguan.');
        setMessages((prev) => [
          ...prev,
          {
            role: 'bot',
            text: 'Maaf, asisten AI sedang tidak tersedia saat ini. Silakan hubungi tim Surabaya melalui formulir kontak atau WhatsApp.',
          },
        ]);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const text = input.trim();
    setInput('');
    await dispatchMessage(text);
  };

  const handleApproveOrder = async () => {
    if (loading || !readyToSubmit) return;
    await dispatchMessage('setuju');
  };

  const handleRetrySave = async () => {
    if (loading || !pendingRetry?.order) return;
    setLoading(true);
    setErrorText('');

    try {
      const res = await apiFetch('/api/chat/retry-save', {
        method: 'POST',
        body: JSON.stringify({
          session_id: sessionId,
          order: pendingRetry.order,
          handoff: pendingRetry.handoff,
          handoff_links: pendingRetry.handoff_links,
        }),
      });

      setSavedOrder(res.saved_order || res.order);
      setReadyToSubmit(false);
      setPendingRetry(null);
      const resolvedHandoff = resolveHandoff(res);
      if (resolvedHandoff) setHandoff(resolvedHandoff);
    } catch (err) {
      setErrorText(
        err?.data?.message || err?.message || 'Penyimpanan ulang gagal. Silakan coba lagi.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open && (
        <div
          role="dialog"
          aria-label="Asisten Tanya AI 99 Cloth"
          className="mb-3 w-[calc(100vw-2.5rem)] sm:w-96 rounded-xl border border-line bg-surface text-text shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
        >
          <div className="bg-bg border-b border-line px-4 py-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-mono text-xs uppercase tracking-widest text-accent">
                Asisten Virtual
              </p>
              <p className="text-base font-semibold text-text truncate">Tanya AI — 99 Cloth Surabaya</p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleNewConversation}
                disabled={loading}
                className="btn btn-ghost px-3 py-1.5 rounded-full font-mono text-xs uppercase tracking-wider"
              >
                Baru
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup chat"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-bg">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-accent text-accent-ink font-medium'
                      : 'bg-surface border border-line text-text'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}

            {messages.length <= 1 && !loading && (
              <div className="flex flex-wrap gap-1.5">
                {QUICK_CHIPS.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    onClick={() => dispatchMessage(c.text)}
                    className="btn btn-ghost px-3 py-1.5 rounded-full text-xs"
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            )}

            {/* Ringkasan draf sementara */}
            {draft?.items?.length > 0 && !savedOrder && (
              <div className="rounded-xl border border-line bg-surface p-3.5 text-sm space-y-2">
                <p className="font-mono text-xs uppercase tracking-widest text-accent">
                  Ringkasan Draf
                </p>
                <div className="space-y-1 text-muted">
                  {draft.customer_name && (
                    <p>
                      Pemesan: <span className="text-text font-medium">{draft.customer_name}</span>
                    </p>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <p>
                      WhatsApp:{' '}
                      <span className="font-mono text-text font-medium">
                        {draft.customer_whatsapp || 'Belum diisi'}
                      </span>
                    </p>
                    {draft.customer_whatsapp && !loading && (
                      <button
                        type="button"
                        onClick={() => {
                          setInput('nomor WA: ');
                          inputRef.current?.focus();
                        }}
                        className="font-mono text-xs uppercase tracking-wider text-accent hover:underline cursor-pointer"
                      >
                        Ubah WA
                      </button>
                    )}
                  </div>
                  {draft.deadline && (
                    <p>
                      Target selesai:{' '}
                      <span className="text-text font-medium">
                        {formatYmdLabel(draft.deadline)}
                        {draft.pickup_time ? ` (${draft.pickup_time} WIB)` : ''}
                      </span>
                    </p>
                  )}
                  <ul className="space-y-1 pt-1 border-t border-line/60">
                    {draft.items.map((item, idx) => (
                      <li key={idx} className="text-text">
                        • {item.quantity} {item.product_code}
                        {item.material_code ? ` (${item.material_code})` : ''}
                        {item.sizes
                          ? ` — ${Object.entries(item.sizes)
                              .map(([k, v]) => `${k}:${v}`)
                              .join(', ')}`
                          : ''}
                        {item.custom_spec
                          ? ` — ${item.custom_spec.width_cm}×${item.custom_spec.height_cm} cm`
                          : ''}
                      </li>
                    ))}
                  </ul>
                </div>

                {readyToSubmit && !pendingRetry && (
                  <button
                    type="button"
                    onClick={handleApproveOrder}
                    disabled={loading}
                    className="btn btn-primary w-full min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
                  >
                    {loading ? 'Memproses...' : 'Setuju & Kirim Pesanan'}
                  </button>
                )}
              </div>
            )}

            {/* Tombol Setuju standalone jika ready_to_submit tanpa items di draft */}
            {readyToSubmit && !draft?.items?.length && !savedOrder && !pendingRetry && (
              <button
                type="button"
                onClick={handleApproveOrder}
                disabled={loading}
                className="btn btn-primary w-full min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                {loading ? 'Memproses...' : 'Setuju'}
              </button>
            )}

            {/* Gagal simpan ke DB setelah order diterima -> tombol ulangi simpan */}
            {pendingRetry && !savedOrder && (
              <div role="alert" className="rounded-xl border border-danger/50 bg-surface p-3.5 text-sm space-y-2.5">
                <p className="font-mono text-xs uppercase tracking-widest text-danger">
                  Penyimpanan Tertunda
                </p>
                <p className="text-text">{errorText}</p>
                <p className="font-mono text-xs text-muted">
                  Kode pesanan: {pendingRetry.order?.order_code}
                </p>
                <button
                  type="button"
                  onClick={handleRetrySave}
                  disabled={loading}
                  className="btn btn-primary w-full min-h-[42px] px-4 py-2 rounded-full text-sm font-semibold uppercase tracking-wider"
                >
                  {loading ? 'Menyimpan...' : 'Coba Simpan Ulang'}
                </button>
              </div>
            )}

            {/* Sukses tersimpan di database FS */}
            {savedOrder && (
              <div className="rounded-xl border border-accent bg-surface p-3.5 text-sm space-y-2.5">
                <p className="font-mono text-xs uppercase tracking-widest text-accent">
                  Pesanan Berhasil Dicatat
                </p>
                <div>
                  <p className="text-muted text-xs">Kode Pesanan:</p>
                  <p className="font-mono text-base font-bold text-text">{savedOrder.order_code}</p>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {handoff?.url && (
                    <a
                      href={handoff.url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-primary px-4 py-2 rounded-full text-sm font-semibold"
                    >
                      {handoff.label}
                    </a>
                  )}
                  <Link
                    to={`/lacak/${encodeURIComponent(savedOrder.order_code)}`}
                    onClick={() => setOpen(false)}
                    className="btn btn-ghost px-4 py-2 rounded-full text-sm font-semibold"
                  >
                    Lacak Pesanan
                  </Link>
                </div>
              </div>
            )}

            {/* Error umum / fallback offline */}
            {(offlineFallback || (errorText && !pendingRetry)) && (
              <div role="alert" className="rounded-xl border border-line bg-surface p-3.5 text-sm space-y-2">
                {errorText && <p className="text-danger">{errorText}</p>}
                <p className="font-medium text-text">Hubungi tim Surabaya langsung:</p>
                <div className="flex flex-wrap gap-2">
                  {lastFailedText && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => dispatchMessage(lastFailedText)}
                      className="btn btn-primary px-3.5 py-1.5 rounded-full font-semibold"
                    >
                      Coba lagi
                    </button>
                  )}
                  <Link
                    to="/kontak"
                    onClick={() => setOpen(false)}
                    className="btn btn-ghost px-3.5 py-1.5 rounded-full font-semibold"
                  >
                    Formulir Kontak
                  </Link>
                  {cleanWa && (
                    <a
                      href={`https://wa.me/${cleanWa}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-ghost px-3.5 py-1.5 rounded-full font-semibold"
                    >
                      WhatsApp
                    </a>
                  )}
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          <form onSubmit={handleSubmitForm} className="p-3 bg-surface border-t border-line flex gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              readOnly={loading}
              aria-busy={loading}
              placeholder="Tulis pesan Anda..."
              className="flex-1 px-4 py-2.5 rounded-full border border-line bg-bg text-text placeholder:text-muted text-sm focus:outline-none focus:border-accent read-only:opacity-60"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="btn btn-primary px-4 py-2.5 rounded-full text-sm font-semibold"
            >
              {loading ? '...' : 'Kirim'}
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Tutup Tanya AI' : 'Buka Tanya AI'}
        className="btn chat-fab ml-auto flex items-center gap-3 min-h-[52px] pl-2.5 pr-5 py-2 rounded-full"
      >
        <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface/20 border border-surface/35 backdrop-blur-xs">
          {open ? (
            <svg className="w-4 h-4 text-accent-ink" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="w-5 h-5 text-accent-ink" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8 10h8M8 14h5m-9 6l1.4-3.6A8.5 8.5 0 1120.5 12a8.5 8.5 0 01-12.1 7.7L4 20z"
              />
            </svg>
          )}
          {!open && (
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5"
            >
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-surface opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-success border border-surface" />
            </span>
          )}
        </span>
        <span className="text-left leading-tight">
          <span className="block text-sm font-bold tracking-wide text-accent-ink">
            {open ? 'Tutup Chat' : 'Tanya AI'}
          </span>
          {!open && (
            <span className="block font-mono text-xs text-accent-ink/85">
              Asisten 99 Cloth
            </span>
          )}
        </span>
      </button>
    </div>
  );
}
