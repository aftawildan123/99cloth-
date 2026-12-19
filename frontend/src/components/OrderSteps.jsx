import React from 'react';

const STEPS = [
  {
    step: '01',
    title: 'Konsultasi',
    desc: 'Diskusikan model pakaian, bahan, warna, jumlah pesanan, dan target waktu bersama tim Surabaya.',
  },
  {
    step: '02',
    title: 'Bayar DP',
    desc: 'Lakukan pembayaran uang muka sesuai kesepakatan dengan admin untuk mengunci jadwal produksi.',
  },
  {
    step: '03',
    title: 'Desain & ACC',
    desc: 'Tim menyiapkan mockup dan detail teknis hingga desain disetujui sebelum bahan dipotong.',
  },
  {
    step: '04',
    title: 'Produksi',
    desc: 'Proses potong, jahit, bordir atau sablon, serta quality control yang bisa dipantau di halaman Lacak.',
  },
  {
    step: '05',
    title: 'Pelunasan',
    desc: 'Setelah produksi selesai, lakukan pelunasan sisa pembayaran sesuai tagihan akhir.',
  },
  {
    step: '06',
    title: 'Ambil / Kirim',
    desc: 'Pesanan siap diambil di cabang Surabaya atau dikirimkan ke alamat Anda.',
  },
];

export default function OrderSteps() {
  return (
    <section id="cara-order" className="on-paper scroll-mt-20 py-16 sm:py-24 bg-paper text-paper-ink">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-widest text-accent">
            ALUR PEMESANAN
          </p>
          <h2 className="mt-2 font-display text-4xl sm:text-6xl uppercase tracking-wide leading-none">
            Cara Order
          </h2>
          <p className="mt-3 text-sm sm:text-base text-paper-ink/80">
            Setiap pesanan dikerjakan made-to-order dengan tahapan yang terstruktur dan transparan.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {STEPS.map((item, idx) => {
            const isPink = idx % 2 === 1;
            return (
              <div
                key={item.step}
                className={`rounded-xl border border-line border-t-4 bg-surface p-6 ${
                  isPink ? 'border-t-accent' : 'border-t-text'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center px-3 py-1 rounded-lg font-display text-3xl leading-none ${
                    isPink ? 'bg-accent text-accent-ink' : 'bg-text text-surface'
                  }`}
                >
                  {item.step}
                </span>
                <h3 className="mt-4 font-semibold text-lg text-paper-ink">{item.title}</h3>
                <p className="mt-1.5 text-sm text-paper-ink/75 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
