import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';

function stripDummy(value) {
  if (!value) return '';
  return String(value).replace(/^\s*\[DUMMY\]\s*/i, '').trim();
}

export default function Contact() {
  const [settings, setSettings] = useState({});
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    apiFetch('/api/public/catalog')
      .then((res) => setSettings(res.site_settings || {}))
      .catch(() => {});
  }, []);

  const address = stripDummy(settings.address);
  const hours = stripDummy(settings.opening_hours || settings.hours);
  const whatsappRaw = stripDummy(settings.whatsapp);
  const whatsappDigits = whatsappRaw.replace(/[^0-9]/g, '');
  const email = stripDummy(settings.email);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/public/contact', {
        method: 'POST',
        body: JSON.stringify({ name, contact, message }),
      });
      setSuccess(res.message || 'Pesan Anda berhasil dikirim. Tim Surabaya akan segera menghubungi Anda.');
      setName('');
      setContact('');
      setMessage('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="on-paper py-12 sm:py-16 bg-paper text-paper-ink">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-6">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-accent">
                CABANG SURABAYA
              </p>
              <h1 className="mt-2 font-display text-5xl uppercase tracking-wide leading-none">
                Hubungi Kami
              </h1>
              <p className="mt-3 text-sm text-paper-ink/75 leading-relaxed">
                Konsultasikan kebutuhan seragam sekolah, kampus, organisasi, maupun perusahaan Anda bersama tim 99 Cloth Surabaya.
              </p>
            </div>

            {(address || hours || whatsappRaw || email) && (
              <div className="rounded-xl border border-paper-ink/15 bg-paper p-6 space-y-4 text-sm">
                {address && (
                  <div>
                    <p className="font-mono text-xs uppercase tracking-widest text-paper-ink/60">
                      ALAMAT SURABAYA
                    </p>
                    <p className="font-semibold mt-0.5">{address}</p>
                  </div>
                )}
                {hours && (
                  <div>
                    <p className="font-mono text-xs uppercase tracking-widest text-paper-ink/60">
                      JAM OPERASIONAL
                    </p>
                    <p className="font-semibold mt-0.5">{hours}</p>
                  </div>
                )}
                {whatsappRaw && (
                  <div>
                    <p className="font-mono text-xs uppercase tracking-widest text-paper-ink/60">
                      WHATSAPP
                    </p>
                    <p className="font-semibold mt-0.5">{whatsappRaw}</p>
                  </div>
                )}
                {email && (
                  <div>
                    <p className="font-mono text-xs uppercase tracking-widest text-paper-ink/60">
                      EMAIL
                    </p>
                    <p className="font-semibold mt-0.5">{email}</p>
                  </div>
                )}
                {whatsappDigits && (
                  <a
                    href={`https://wa.me/${whatsappDigits}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-primary flex items-center justify-center min-h-[44px] w-full px-5 py-2.5 rounded-full font-semibold text-xs uppercase tracking-wider"
                  >
                    Chat via WhatsApp ↗
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="md:col-span-7">
            <div className="rounded-xl border border-line bg-surface text-text p-6 sm:p-8">
              <h2 className="font-display text-3xl uppercase text-text">
                Kirim Pesan
              </h2>
              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {error && (
                  <div className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
                    {error}
                  </div>
                )}
                {success && (
                  <div className="rounded-xl border border-success/40 bg-success/10 p-3 text-xs text-success">
                    {success}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-text mb-1">Nama Lengkap *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama Anda atau Instansi"
                    className="w-full px-4 py-2.5 rounded-xl border border-line bg-bg text-text placeholder:text-muted text-sm focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-text mb-1">
                    WhatsApp / Email *
                  </label>
                  <input
                    type="text"
                    required
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="0812xxxxxxxx / email@domain.com"
                    className="w-full px-4 py-2.5 rounded-xl border border-line bg-bg text-text placeholder:text-muted text-sm focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-text mb-1">Pesan *</label>
                  <textarea
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Ceritakan kebutuhan seragam atau pertanyaan Anda..."
                    className="w-full px-4 py-2.5 rounded-xl border border-line bg-bg text-text placeholder:text-muted text-sm focus:outline-none focus:border-accent"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn-primary min-h-[44px] px-7 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
                >
                  {submitting ? 'Mengirim...' : 'Kirim Pesan'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
