import React from 'react';
import { Link } from 'react-router-dom';
import OrderSteps from '../../components/OrderSteps';

export default function HowToOrder() {
  return (
    <div className="bg-bg text-text">
      <section className="py-12 sm:py-16 border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="font-mono text-xs uppercase tracking-widest text-accent">
            99 CLOTH SURABAYA
          </p>
          <h1 className="mt-2 font-display text-5xl sm:text-7xl uppercase tracking-wide text-text leading-none">
            Cara Pesan
          </h1>
          <p className="mt-3 text-sm sm:text-base text-muted max-w-2xl">
            Ikuti 6 langkah mudah pemesanan konveksi custom di 99 Cloth Cabang Surabaya — mulai dari konsultasi, desain &amp; ACC, hingga produksi dan pengambilan.
          </p>
        </div>
      </section>

      <OrderSteps />

      <section className="bg-bg text-text py-14 sm:py-20 border-t border-line">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
          <h2 className="font-display text-4xl sm:text-5xl uppercase tracking-wide text-text">
            Siap Memulai Pesanan Anda?
          </h2>
          <p className="text-sm text-muted max-w-lg mx-auto">
            Harga dikonfirmasi admin setelah konsultasi spesifikasi, bahan, desain, dan jumlah pesanan.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/pesan"
              className="btn btn-primary inline-flex items-center justify-center min-h-[44px] px-7 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
            >
              Ajukan Pesanan
            </Link>
            <Link
              to="/katalog"
              className="btn btn-ghost inline-flex items-center justify-center min-h-[44px] px-7 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
            >
              Lihat Katalog
            </Link>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('chatbot:open'))}
              className="btn btn-ghost inline-flex items-center justify-center min-h-[44px] px-7 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
            >
              Tanya Chatbot
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
