import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import OrderSteps from '../../components/OrderSteps';
import ProductGrid from '../../components/ProductGrid';
import { apiFetch } from '../../lib/api';

const WHY_POINTS = [
  {
    num: '01',
    title: 'Produksi Custom Sesuai Kebutuhan',
    desc: 'Setiap model, warna, bahan, dan detail bordir atau sablon disesuaikan dengan identitas instansi maupun komunitas Anda.',
  },
  {
    num: '02',
    title: 'Pilihan Bahan Terstandar',
    desc: 'Tersedia beragam material seperti katun combed, lacoste, american drill, hingga taslan yang bisa dikonsultasikan sebelum produksi.',
  },
  {
    num: '03',
    title: 'Validasi Desain Sebelum Potong',
    desc: 'Mockup dan detail teknis wajib disetujui terlebih dahulu agar hasil akhir sesuai dengan ekspektasi tim Anda.',
  },
  {
    num: '04',
    title: 'Pelacakan Progres Transparan',
    desc: 'Pantau setiap tahapan mulai dari konsultasi, desain, produksi, hingga siap diambil langsung melalui halaman Lacak Pesanan.',
  },
  {
    num: '05',
    title: 'Mendukung Ukuran Standar & Custom',
    desc: 'Pemesanan mendukung rincian size chart lengkap maupun spesifikasi ukuran khusus sesuai kebutuhan peserta.',
  },
  {
    num: '06',
    title: 'Konsultasi Langsung Tim Surabaya',
    desc: 'Komunikasi mudah bersama tim cabang Surabaya melalui formulir web maupun saluran kontak resmi.',
  },
];

function stripDummy(val) {
  if (!val) return '';
  return String(val).replace(/^\s*\[DUMMY\]\s*/i, '').trim();
}

export default function Home() {
  const navigate = useNavigate();
  const location = useLocation();
  const [products, setProducts] = useState([]);
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [trackCode, setTrackCode] = useState('');

  useEffect(() => {
    if (!loading && location.hash === '#cara-order') {
      setTimeout(() => {
        document.getElementById('cara-order')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
  }, [loading, location.hash, location.pathname]);

  useEffect(() => {
    let active = true;
    apiFetch('/api/public/catalog')
      .then((res) => {
        if (active) {
          setProducts((res.products || []).filter((p) => p.is_active !== false));
          setSettings(res.site_settings || {});
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const whatsappDigits = stripDummy(settings.whatsapp).replace(/[^0-9]/g, '');

  const tickerItems = products.length
    ? products.map((p) => p.name.toUpperCase())
    : ['KAOS', 'POLO', 'JAKET', 'JERSEY', 'PDH', 'PDL', 'ALMAMATER', 'VEST'];
  const tickerGroup = [...tickerItems, ...tickerItems];

  return (
    <div>
      {/* 1. Hero Konveksi 99 */}
      <section className="brand-hero text-text py-20 sm:py-28 border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface border border-line font-mono text-xs uppercase tracking-widest text-accent font-semibold">
            <span className="w-2 h-2 rounded-full bg-accent" aria-hidden="true" />
            99 CLOTH · CABANG SURABAYA · MADE-TO-ORDER
          </p>

          <h1 className="mt-5 font-display text-6xl sm:text-8xl lg:text-[116px] uppercase leading-[0.95] tracking-tight max-w-4xl">
            PAKAIAN YANG <span className="text-accent">DIBUAT</span> UNTUKMU.
          </h1>

          <p className="mt-6 text-sm sm:text-base text-muted max-w-xl leading-relaxed">
            Konveksi custom cabang Surabaya untuk kebutuhan seragam instansi, kampus, sekolah, perusahaan, dan komunitas. Diproduksi sesuai pesanan, bukan stok jadi.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link
              to="/pesan"
              className="btn btn-primary inline-flex items-center justify-center min-h-[44px] px-7 py-3 rounded-full text-sm font-semibold uppercase tracking-wider"
            >
              Ajukan Pesanan
            </Link>
            <Link
              to="/katalog"
              className="btn btn-ghost bg-surface inline-flex items-center justify-center min-h-[44px] px-7 py-3 rounded-full text-sm font-semibold uppercase tracking-wider"
            >
              Jelajahi Katalog
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Ticker Berjalan Tanpa Celah */}
      <div className="ticker overflow-hidden bg-text text-surface py-3.5" aria-hidden="true">
        <div className="ticker-track">
          {[0, 1].map((k) => (
            <ul key={k} className="ticker-group">
              {tickerGroup.map((t, i) => (
                <li key={i}>
                  {t}
                  <span className="ticker-dot">•</span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>

      {/* 3. Katalog Produk */}
      <section className="bg-bg text-text py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-accent">
                PRODUKSI CUSTOM
              </p>
              <h2 className="mt-2 font-display text-4xl sm:text-6xl uppercase tracking-wide text-text leading-none">
                Katalog Produk
              </h2>
              <p className="mt-3 text-sm sm:text-base text-muted max-w-xl">
                Pilih jenis pakaian untuk melihat detail bahan, tabel ukuran, dan mengajukan konsultasi produksi.
              </p>
            </div>

            <Link
              to="/katalog"
              className="font-mono text-xs sm:text-sm uppercase tracking-wider text-muted hover:text-accent transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-accent"
            >
              JELAJAHI SEMUA PRODUK ↗
            </Link>
          </div>

          {loading ? (
            <div className="py-16 text-center font-mono text-xs uppercase tracking-widest text-muted">
              Memuat katalog...
            </div>
          ) : (
            <ProductGrid products={products.slice(0, 8)} />
          )}
        </div>
      </section>

      {/* 4. Cara Order (Section Terang) */}
      <OrderSteps />

      {/* 5. Lacak Pesananmu */}
      <section className="py-14 sm:py-20 bg-surface text-text border-t border-line">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
          <p className="font-mono text-xs uppercase tracking-widest text-accent">
            LACAK PROGRES PRODUKSI
          </p>
          <h2 className="font-display text-4xl sm:text-5xl uppercase tracking-wide text-text leading-none">
            Lacak pesananmu
          </h2>
          <p className="text-sm text-muted max-w-lg mx-auto">
            Masukkan kode pesanan untuk melihat status konsultasi, desain, produksi, hingga kesiapan pengambilan.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const normalized = trackCode.trim().toUpperCase();
              if (!normalized) return;
              navigate(`/lacak/${encodeURIComponent(normalized)}`);
            }}
            className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 max-w-lg mx-auto"
          >
            <input
              type="text"
              aria-label="Kode pesanan"
              value={trackCode}
              onChange={(e) => setTrackCode(e.target.value)}
              placeholder="Contoh: ORD-2026-0055"
              className="flex-1 min-h-[44px] rounded-full border border-line bg-bg px-5 text-sm font-mono uppercase text-text placeholder:text-muted focus:outline-none focus:border-accent"
            />
            <button
              type="submit"
              className="btn btn-primary min-h-[44px] px-7 py-2.5 rounded-full text-sm font-semibold uppercase tracking-wider shrink-0"
            >
              Lacak Pesanan
            </button>
          </form>
        </div>
      </section>

      {/* 6. Kenapa 99 Cloth */}
      <section className="py-16 sm:py-24 bg-bg text-text border-t border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-widest text-accent">
              KENAPA 99 CLOTH
            </p>
            <h2 className="mt-2 font-display text-4xl sm:text-6xl uppercase tracking-wide text-text leading-none">
              Standar Produksi Surabaya
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {WHY_POINTS.map((pt, idx) => {
              const isPink = idx % 2 === 0;
              return (
                <div
                  key={pt.num}
                  className={`rounded-xl border border-line border-t-4 bg-surface p-6 ${
                    isPink ? 'border-t-accent' : 'border-t-text'
                  }`}
                >
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full font-mono text-xs font-bold ${
                      isPink ? 'bg-accent/15 text-accent' : 'bg-text/10 text-text'
                    }`}
                  >
                    {pt.num}
                  </span>
                  <h3 className="mt-3 font-semibold text-base text-text">{pt.title}</h3>
                  <p className="mt-1.5 text-sm text-muted leading-relaxed">{pt.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. CTA Accent */}
      <section className="bg-accent text-accent-ink py-16 sm:py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-accent-ink/80">
              SIAP PRODUKSI
            </p>
            <h2 className="mt-2 font-display text-4xl sm:text-5xl uppercase tracking-wide leading-none">
              Konsultasikan pesanan Anda sekarang
            </h2>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/pesan"
              className="btn btn-on-accent inline-flex items-center justify-center min-h-[44px] px-7 py-3 rounded-full text-sm font-semibold uppercase tracking-wider"
            >
              Ajukan Pesanan
            </Link>
            {whatsappDigits ? (
              <a
                href={`https://wa.me/${whatsappDigits}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-on-accent-ghost inline-flex items-center justify-center min-h-[44px] px-7 py-3 rounded-full text-sm font-semibold uppercase tracking-wider"
              >
                Hubungi Kami
              </a>
            ) : (
              <Link
                to="/kontak"
                className="btn btn-on-accent-ghost inline-flex items-center justify-center min-h-[44px] px-7 py-3 rounded-full text-sm font-semibold uppercase tracking-wider"
              >
                Hubungi Kami
              </Link>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
