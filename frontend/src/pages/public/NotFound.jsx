import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../lib/api';

function stripDummy(val) {
  if (!val) return '';
  return String(val).replace(/^\s*\[DUMMY\]\s*/i, '').trim();
}

export default function NotFound() {
  const [settings, setSettings] = useState({});

  useEffect(() => {
    let active = true;
    apiFetch('/api/public/catalog')
      .then((res) => {
        if (active) setSettings(res.site_settings || {});
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const address = stripDummy(settings.address);
  const whatsapp = stripDummy(settings.whatsapp);
  const email = stripDummy(settings.email);

  return (
    <div className="bg-bg text-text py-20 sm:py-28">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
        <p className="font-mono text-xs uppercase tracking-widest text-accent">
          KESALAHAN 404
        </p>
        <h1 className="font-display text-7xl sm:text-9xl uppercase tracking-wide text-text leading-none">
          404
        </h1>
        <h2 className="font-display text-3xl sm:text-4xl uppercase tracking-wide text-text">
          Halaman tidak ditemukan
        </h2>
        <p className="text-sm text-muted max-w-md mx-auto">
          Halaman yang Anda cari tidak tersedia atau alamatnya sudah berubah.
        </p>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            to="/"
            className="btn btn-primary inline-flex items-center justify-center min-h-[44px] px-7 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
          >
            Ke Beranda
          </Link>
          <Link
            to="/katalog"
            className="btn btn-ghost inline-flex items-center justify-center min-h-[44px] px-7 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
          >
            Lihat Katalog
          </Link>
        </div>

        {(address || whatsapp || email) && (
          <div className="mt-10 rounded-xl border border-line bg-surface p-5 text-xs text-muted space-y-1 max-w-md mx-auto">
            <p className="font-mono text-xs uppercase tracking-widest text-accent mb-1">
              Kontak Cabang Surabaya
            </p>
            {address && <p>{address}</p>}
            {whatsapp && <p>WhatsApp: {whatsapp}</p>}
            {email && <p>Email: {email}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
