import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Garment from '../../components/Garment';
import ProductConfigurator from '../../components/ProductConfigurator';
import { apiFetch } from '../../lib/api';

const PRODUCT_GALLERIES = {
  JAKET: [
    { src: '/storage/products/jaket-drill.jpg', label: 'Jaket Drill' },
    { src: '/storage/products/jaket-bomber.jpg', label: 'Jaket Bomber' },
    { src: '/storage/products/jaket-corduroy.jpg', label: 'Jaket Corduroy' },
    { src: '/storage/products/jaket-corduroy-reguler.jpg', label: 'Jaket Corduroy Reguler' },
    { src: '/storage/products/jaket-drill-2.jpg', label: 'Jaket Drill (Varian 2)' },
  ],
  PDH: [
    { src: '/storage/products/pdh-reguler.jpg', label: 'PDH Reguler' },
    { src: '/storage/products/pdh-2-in-1.jpg', label: 'PDH 2 in 1' },
    { src: '/storage/products/pdh-motif.jpg', label: 'PDH Motif' },
  ],
};

export default function ProductDetail() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [colors, setColors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const [imgError, setImgError] = useState(false);
  const [activePhoto, setActivePhoto] = useState('');

  const loadProduct = useCallback(() => {
    setLoading(true);
    setNotFound(false);
    setFetchError('');
    setImgError(false);
    setActivePhoto('');

    Promise.all([
      apiFetch(`/api/public/products/${encodeURIComponent(code)}`),
      apiFetch('/api/public/catalog').catch(() => ({ colors: [] })),
    ])
      .then(([prodRes, catRes]) => {
        setProduct(prodRes.data || prodRes);
        setColors(catRes.colors || []);
      })
      .catch((err) => {
        if (err?.status === 404) {
          setNotFound(true);
        } else {
          setFetchError(err?.message || 'Gagal memuat detail produk.');
        }
      })
      .finally(() => {
        setLoading(false);
      });
  }, [code]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  const handleOrderNow = (configured) => {
    navigate('/pesan', {
      state: { configuredItem: configured },
    });
  };

  const handleAskChatbot = (prod) => {
    window.dispatchEvent(
      new CustomEvent('chatbot:open', {
        detail: {
          prompt: `Saya ingin konsultasi tentang produk ${prod.name}`,
        },
      })
    );
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center font-mono text-xs uppercase tracking-widest text-muted">
        Memuat detail produk...
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="inline-flex w-12 h-12 items-center justify-center rounded-full border border-danger/40 bg-surface text-danger font-bold">
          !
        </div>
        <h1 className="font-display text-3xl uppercase text-text">Gagal Memuat Produk</h1>
        <p className="text-sm text-muted">{fetchError}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={loadProduct}
            className="btn btn-primary min-h-[44px] px-6 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
          >
            Coba Lagi
          </button>
          <Link
            to="/katalog"
            className="btn btn-ghost inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
          >
            Kembali ke Katalog
          </Link>
        </div>
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <p className="font-mono text-xs uppercase tracking-widest text-accent">Tidak Tersedia</p>
        <h1 className="font-display text-4xl uppercase text-text">
          Produk ini sedang tidak tersedia
        </h1>
        <p className="text-sm text-muted">
          Produk yang Anda cari tidak ditemukan atau sedang dinonaktifkan dari katalog.
        </p>
        <Link
          to="/katalog"
          className="btn btn-primary inline-flex items-center justify-center min-h-[44px] px-7 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
        >
          ← Kembali ke Katalog
        </Link>
      </div>
    );
  }

  return (
    <div className="py-10 sm:py-16 bg-bg text-text">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <Link
          to="/katalog"
          className="inline-flex items-center min-h-[44px] font-mono text-xs uppercase tracking-widest text-muted hover:text-accent"
        >
          ← Kembali ke Katalog
        </Link>

        <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Kiri: Foto besar 4:5 + Galeri Varian */}
          <div className="lg:col-span-5 space-y-3">
            {(() => {
              const gallery = PRODUCT_GALLERIES[product.code] || [];
              const displaySrc = activePhoto || product.image_path;
              const activeItem = gallery.find((g) => g.src === displaySrc);
              return (
                <>
                  <div className="relative aspect-[4/5] w-full rounded-[2px] overflow-hidden bg-surface border border-line flex items-center justify-center">
                    {displaySrc && !imgError ? (
                      <img
                        src={displaySrc}
                        alt={activeItem?.label || product.name}
                        onError={() => setImgError(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center p-8 text-muted">
                        <Garment code={product.code} category={product.category} className="w-32 h-36 text-muted" />
                        <span className="mt-3 font-mono text-xs uppercase tracking-widest text-muted">
                          {product.code}
                        </span>
                      </div>
                    )}
                    {activeItem?.label && !imgError && (
                      <span className="absolute bottom-3 left-3 bg-text/90 text-surface px-3 py-1 rounded-full font-mono text-xs uppercase tracking-wider">
                        {activeItem.label}
                      </span>
                    )}
                  </div>

                  {gallery.length > 1 && (
                    <div className="grid grid-cols-5 gap-2">
                      {gallery.map((g) => {
                        const isSelected = displaySrc === g.src;
                        return (
                          <button
                            key={g.src}
                            type="button"
                            onClick={() => {
                              setImgError(false);
                              setActivePhoto(g.src);
                            }}
                            title={g.label}
                            aria-label={`Lihat ${g.label}`}
                            className={`aspect-square rounded-lg overflow-hidden border-2 transition-colors cursor-pointer ${
                              isSelected ? 'border-accent' : 'border-line hover:border-accent/60'
                            }`}
                          >
                            <img src={g.src} alt={g.label} className="w-full h-full object-cover" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              );
            })()}
          </div>

          {/* Kanan: Spesifikasi & Konfigurator */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-accent">
                {product.category || 'PRODUK CUSTOM'}
              </p>
              <h1 className="mt-2 font-display text-5xl sm:text-6xl uppercase tracking-wide text-text leading-none">
                {product.name}
              </h1>
              {product.description && (
                <p className="mt-4 text-sm sm:text-base text-muted leading-relaxed">
                  {product.description}
                </p>
              )}
            </div>

            {product.size_charts?.length > 0 && (
              <div className="rounded-xl border border-line bg-surface p-5">
                <p className="font-mono text-xs uppercase tracking-widest text-muted mb-3">
                  Tabel Ukuran (cm)
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-line font-mono text-xs uppercase tracking-widest text-muted">
                        <th className="py-2">Ukuran</th>
                        <th className="py-2">Lebar (cm)</th>
                        <th className="py-2">Panjang (cm)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {product.size_charts.map((sc) => (
                        <tr key={sc.size_code} className="border-b border-line/50 last:border-0">
                          <td className="py-2.5 font-semibold text-text">{sc.size_code}</td>
                          <td className="py-2.5 text-muted">{sc.width_cm ?? '—'}</td>
                          <td className="py-2.5 text-muted">{sc.length_cm ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {product.code === 'LANYARD' && (
              <div className="rounded-xl border border-line bg-surface p-5 space-y-2 text-xs text-muted">
                <p className="font-mono text-xs uppercase tracking-widest text-accent">
                  Panduan Ukuran Desain Lanyard
                </p>
                <ul className="space-y-1 list-disc list-inside text-text">
                  <li>Total panjang desain yang harus dibuat: <strong className="font-mono">95 × 2,4 cm</strong></li>
                  <li>Area desain tampak depan: <strong className="font-mono">85 × 2,4 cm</strong></li>
                  <li>Ukuran lipatan: kanan <strong className="font-mono">5 cm</strong> &amp; kiri <strong className="font-mono">5 cm</strong></li>
                  <li>Tinggi logo/tulisan maksimal <strong className="font-mono">1,8 cm</strong> (lebar menyesuaikan)</li>
                </ul>
              </div>
            )}

            {product.code === 'ID_CARD' && (
              <div className="rounded-xl border border-line bg-surface p-5 space-y-2 text-xs text-muted">
                <p className="font-mono text-xs uppercase tracking-widest text-accent">
                  Panduan Ukuran Desain ID Card
                </p>
                <ul className="space-y-1 list-disc list-inside text-text">
                  <li>Ukuran desain yang harus dibuat: <strong className="font-mono">8,8 × 5,6 cm</strong></li>
                  <li>Ukuran finishing: <strong className="font-mono">8,6 × 5,4 cm</strong></li>
                  <li>Jarak tulisan/logo minimal <strong className="font-mono">0,2 cm</strong> dari tepi agar tidak terpotong finishing</li>
                  <li>Tengah atas turun minimal <strong className="font-mono">0,6 cm</strong> &amp; samping minimal <strong className="font-mono">0,55 cm</strong> agar tidak tertutup cover/casing</li>
                </ul>
              </div>
            )}

            <ProductConfigurator
              product={product}
              colors={colors}
              submitLabel="Pesan Sekarang"
              onSubmit={handleOrderNow}
              onAskChatbot={handleAskChatbot}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
