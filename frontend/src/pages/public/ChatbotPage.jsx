import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../lib/api';

const SESSION_KEY = '99cloth_chat_session';

const POPULAR_QUESTIONS = [
  'Bahan kaos yang tersedia apa saja?',
  'Bagaimana cara pemesanan seragam PDH?',
  'Saya ingin pesan 30 kaos Cotton Combed',
  'Berapa lama estimasi waktu pengerjaan?',
];

const QUICK_CATALOG_CHIPS = [
  { label: 'Seragam PDH & Almamater', text: 'Saya ingin tanya tentang pembuatan Seragam PDH dan Almamater' },
  { label: 'Jersey & Kaos', text: 'Saya ingin pesan Kaos atau Jersey custom' },
  { label: 'ID Card & Lanyard', text: 'Saya butuh ID Card dan Lanyard untuk panitia' },
];

const INITIAL_BOT_MESSAGE = {
  role: 'bot',
  text: 'Halo! Saya asisten virtual 99 Cloth Surabaya. Silakan pilih topik di samping atau ketik pesanan Anda.',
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
    };
  }
  if (res?.handoff_links?.whatsapp) {
    return {
      label: 'Lanjut ke WhatsApp Admin',
      url: res.handoff_links.whatsapp,
    };
  }
  return null;
}

export default function ChatbotPage() {
  const [sessionId, setSessionId] = useState(() => getStoredSessionId());
  const [healthStatus, setHealthStatus] = useState('checking'); // checking | active | inactive
  const [whatsappAdmin, setWhatsappAdmin] = useState('');
  const [messages, setMessages] = useState([INITIAL_BOT_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState(null);
  const [readyToSubmit, setReadyToSubmit] = useState(false);
  const [savedOrder, setSavedOrder] = useState(null);
  const [handoff, setHandoff] = useState(null);
  const [pendingRetry, setPendingRetry] = useState(null);
  const [lastFailedText, setLastFailedText] = useState('');
  const [errorText, setErrorText] = useState('');
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!loading) {
      inputRef.current?.focus();
    }
  }, [loading]);

  useEffect(() => {
    apiFetch('/api/chat/health')
      .then(() => setHealthStatus('active'))
      .catch(() => setHealthStatus('inactive'));

    apiFetch('/api/public/catalog')
      .then((res) => {
        const wa = String(res.site_settings?.whatsapp || '').replace(/^\s*\[DUMMY\]\s*/i, '').replace(/[^0-9]/g, '');
        setWhatsappAdmin(wa);
      })
      .catch(() => {});

    apiFetch(`/api/chat/history?session_id=${encodeURIComponent(sessionId)}`)
      .then((res) => {
        if (Array.isArray(res?.messages) && res.messages.length > 0) {
          setMessages(res.messages);
        }
        if (res?.saved_order) {
          setSavedOrder(res.saved_order);
        }
      })
      .catch(() => {});
  }, [sessionId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, readyToSubmit, savedOrder, pendingRetry, errorText]);

  const handleReset = async () => {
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
      setMessages([INITIAL_BOT_MESSAGE]);
      setDraft(null);
      setReadyToSubmit(false);
      setSavedOrder(null);
      setHandoff(null);
      setPendingRetry(null);
      setLastFailedText('');
      setErrorText('');
      setInput('');
      setLoading(false);
    }
  };

  const sendMessage = async (textToSend) => {
    const trimmed = String(textToSend || '').trim();
    if (!trimmed || loading) return;

    setErrorText('');
    setLastFailedText('');
    setPendingRetry(null);
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setLoading(true);

    try {
      const res = await apiFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({ session_id: sessionId, text: trimmed }),
      });

      setMessages((prev) => [...prev, { role: 'bot', text: res.reply || 'Pesan diterima.' }]);
      setDraft(res.draft || null);
      setReadyToSubmit(Boolean(res.ready_to_submit));

      if (res.saved_order || (res.order && res.synced_order_id)) {
        setSavedOrder(res.saved_order || res.order);
        setReadyToSubmit(false);
        const h = resolveHandoff(res);
        if (h) setHandoff(h);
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
        setErrorText(err.data.message);
      } else {
        setLastFailedText(trimmed);
        setErrorText(err?.message || 'Gagal mengirim pesan ke chatbot.');
      }
    } finally {
      setLoading(false);
    }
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
      setPendingRetry(null);
      setReadyToSubmit(false);
      const h = resolveHandoff(res);
      if (h) setHandoff(h);
    } catch (err) {
      setErrorText(err?.data?.message || 'Penyimpanan ulang gagal. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-bg text-text py-10 sm:py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-accent">
              99 CLOTH SURABAYA
            </p>
            <h1 className="mt-1 font-display text-5xl uppercase tracking-wide text-text leading-none">
              Tanya Chatbot
            </h1>
            <p className="mt-2 text-xs text-muted">
              Konsultasikan produk, bahan, dan buat draf pesanan. Harga dikonfirmasi admin.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border font-mono text-xs uppercase tracking-wider ${
                healthStatus === 'active'
                  ? 'border-success/40 bg-surface text-success'
                  : healthStatus === 'inactive'
                    ? 'border-danger/40 bg-surface text-danger'
                    : 'border-line bg-surface text-muted'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${healthStatus === 'active' ? 'bg-success' : healthStatus === 'inactive' ? 'bg-danger' : 'bg-muted'}`} />
              {healthStatus === 'active' ? 'Aktif' : healthStatus === 'inactive' ? 'Tidak aktif' : 'Memeriksa...'}
            </span>
            <button
              type="button"
              onClick={handleReset}
              disabled={loading}
              className="btn btn-ghost min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sidebar Pertanyaan Populer & Katalog Cepat */}
          <aside className="lg:col-span-4 space-y-5">
            <div className="rounded-xl border border-line bg-surface p-5 space-y-3">
              <p className="font-mono text-xs uppercase tracking-widest text-accent">
                Katalog Cepat
              </p>
              <div className="flex flex-wrap gap-2">
                {QUICK_CATALOG_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={loading}
                    onClick={() => sendMessage(chip.text)}
                    className="btn btn-ghost px-3.5 py-1.5 rounded-full text-xs text-left"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5 space-y-3">
              <p className="font-mono text-xs uppercase tracking-widest text-muted">
                Pertanyaan Populer
              </p>
              <div className="space-y-2">
                {POPULAR_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={loading}
                    onClick={() => sendMessage(q)}
                    className="btn btn-ghost w-full text-left px-3.5 py-2 rounded-xl text-xs"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {healthStatus === 'inactive' && (
              <div className="rounded-xl border border-danger/40 bg-surface p-5 space-y-3 text-xs">
                <p className="font-semibold text-danger">Chatbot sedang tidak aktif</p>
                <p className="text-muted">
                  Anda tetap bisa mengajukan pesanan melalui formulir atau menghubungi admin Surabaya.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link to="/kontak" className="btn btn-primary px-4 py-2 rounded-full font-semibold">
                    Formulir Kontak
                  </Link>
                  {whatsappAdmin && (
                    <a
                      href={`https://wa.me/${whatsappAdmin}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-ghost px-4 py-2 rounded-full font-semibold"
                    >
                      WhatsApp
                    </a>
                  )}
                </div>
              </div>
            )}
          </aside>

          {/* Area Percakapan */}
          <div className="lg:col-span-8 rounded-xl border border-line bg-surface overflow-hidden flex flex-col min-h-[520px] max-h-[75vh]">
            <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-bg">
              {messages.map((m, idx) => (
                <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[82%] rounded-xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                      m.role === 'user'
                        ? 'bg-accent text-accent-ink font-medium'
                        : 'bg-surface border border-line text-text'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="rounded-xl border border-line bg-surface px-4 py-2 font-mono text-xs text-muted">
                    Sedang mengetik...
                  </div>
                </div>
              )}

              {draft?.items?.length > 0 && !savedOrder && (
                <div className="rounded-xl border border-line bg-surface p-4 text-xs space-y-2">
                  <p className="font-mono text-xs uppercase tracking-widest text-accent">
                    Ringkasan Pesanan Sementara
                  </p>
                  {draft.customer_name && <p>Pemesan: <strong className="text-text">{draft.customer_name}</strong></p>}
                  <div className="flex items-center justify-between gap-2">
                    <p>
                      WhatsApp:{' '}
                      <strong className="font-mono text-text">
                        {draft.customer_whatsapp || 'Belum diisi'}
                      </strong>
                    </p>
                    {draft.customer_whatsapp && !loading && (
                      <button
                        type="button"
                        onClick={() => setInput('nomor WA: ')}
                        className="font-mono text-xs uppercase tracking-wider text-accent hover:underline cursor-pointer"
                      >
                        Ubah WA
                      </button>
                    )}
                  </div>
                  {draft.deadline && <p>Tenggat: <strong className="text-text">{formatYmdLabel(draft.deadline)}</strong></p>}
                  <ul className="space-y-1 pt-1 border-t border-line/60">
                    {draft.items.map((it, i) => (
                      <li key={i}>
                        • {it.quantity} {it.product_code}{it.material_code ? ` (${it.material_code})` : ''}
                      </li>
                    ))}
                  </ul>
                  {readyToSubmit && !pendingRetry && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => sendMessage('setuju')}
                      className="btn btn-primary w-full min-h-[42px] px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
                    >
                      {loading ? 'Memproses...' : 'Setuju'}
                    </button>
                  )}
                </div>
              )}

              {pendingRetry && !savedOrder && (
                <div role="alert" className="rounded-xl border border-danger/50 bg-surface p-4 text-xs space-y-2">
                  <p className="text-danger font-medium">{errorText}</p>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleRetrySave}
                    className="btn btn-primary px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
                  >
                    {loading ? 'Menyimpan...' : 'Coba Simpan Ulang'}
                  </button>
                </div>
              )}

              {savedOrder && (
                <div className="rounded-xl border border-accent bg-surface p-4 text-xs space-y-2.5">
                  <p className="font-mono text-xs uppercase tracking-widest text-accent">Draf Berhasil Disimpan</p>
                  <p className="font-mono text-lg font-bold text-text">{savedOrder.order_code}</p>
                  <div className="flex flex-wrap gap-2">
                    {handoff?.url && (
                      <a href={handoff.url} target="_blank" rel="noreferrer" className="btn btn-primary px-4 py-2 rounded-full font-semibold">
                        {handoff.label}
                      </a>
                    )}
                    <Link to={`/lacak/${encodeURIComponent(savedOrder.order_code)}`} className="btn btn-ghost px-4 py-2 rounded-full font-semibold">
                      Lacak pesanan
                    </Link>
                  </div>
                </div>
              )}

              {errorText && !pendingRetry && (
                <div role="alert" className="rounded-xl border border-danger/50 bg-surface p-3.5 text-xs space-y-2">
                  <p className="text-danger">{errorText}</p>
                  {lastFailedText && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => sendMessage(lastFailedText)}
                      className="btn btn-primary px-4 py-1.5 rounded-full text-xs font-semibold"
                    >
                      Coba lagi
                    </button>
                  )}
                </div>
              )}

              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = input.trim();
                if (!val || loading) return;
                setInput('');
                sendMessage(val);
              }}
              className="p-4 bg-surface border-t border-line flex gap-2"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                readOnly={loading}
                aria-busy={loading}
                placeholder="Ketik pesan atau pesanan Anda..."
                className="flex-1 min-h-[44px] px-4 rounded-full border border-line bg-bg text-text placeholder:text-muted text-sm focus:outline-none focus:border-accent read-only:opacity-60"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="btn btn-primary min-h-[44px] px-6 rounded-full text-sm font-semibold uppercase tracking-wider"
              >
                {loading ? '...' : 'Kirim'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
