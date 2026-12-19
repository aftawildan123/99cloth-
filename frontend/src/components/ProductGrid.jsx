import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Garment from './Garment';

function ProductCard({ product, index }) {
  const [imgError, setImgError] = useState(false);
  const numberLabel = String(index + 1).padStart(2, '0');
  const categoryLabel = (product.category || 'CUSTOM').toUpperCase();

  return (
    <Link
      to={`/katalog/${product.code}`}
      className="group block rounded-[2px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
    >
      {/* Frame gambar 4:5 */}
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[2px] brand-card-canvas border border-line shadow-sm transition-colors group-hover:border-accent">
        {product.image_path && !imgError ? (
          <img
            src={product.image_path}
            alt={product.name}
            onError={() => setImgError(true)}
            className="product-card-img h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="product-card-img flex h-full w-full flex-col items-center justify-center p-6 transition-transform duration-500 group-hover:scale-105">
            <Garment code={product.code} category={product.category} className="w-24 h-28 text-text/80" />
            <span className="mt-2 font-mono text-xs font-semibold uppercase tracking-widest text-text/70">
              {product.code}
            </span>
          </div>
        )}

        {/* Badge Kiri Atas: Kategori */}
        <span className="absolute top-3 left-3 max-w-[calc(100%-1.5rem)] rounded-[2px] bg-text px-2.5 py-1 font-sans text-xs font-semibold uppercase tracking-wide leading-snug text-surface shadow-xs">
          {categoryLabel}
        </span>

        {/* Tombol Panah Kanan Bawah 36x36 */}
        <span
          aria-hidden="true"
          className="absolute right-3 bottom-3 flex h-9 w-9 items-center justify-center bg-text text-surface transition-colors duration-200 group-hover:bg-accent group-hover:text-accent-ink shadow-xs"
        >
          ↗
        </span>
      </div>

      {/* Info Bawah Gambar */}
      <div className="mt-3 space-y-1">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="font-mono text-xs text-muted shrink-0">{numberLabel}</span>
          <h3 className="text-sm sm:text-base font-bold uppercase tracking-wide text-text leading-snug">
            {product.name}
          </h3>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
          <p className="font-mono text-xs uppercase tracking-wider text-muted transition-colors group-hover:text-accent">
            LIHAT PRODUK ↗
          </p>
          <span className="font-mono text-xs uppercase tracking-wide text-muted hidden sm:inline">
            HARGA VIA KONSULTASI
          </span>
        </div>
      </div>
    </Link>
  );
}

export default function ProductGrid({ products = [] }) {
  const activeProducts = products.filter((p) => p.is_active !== false);

  if (!activeProducts.length) {
    return (
      <div className="rounded-[2px] border border-line bg-surface p-10 text-center font-mono text-sm uppercase tracking-wider text-muted">
        Belum ada produk yang tersedia untuk kategori ini.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5 sm:gap-6">
      {activeProducts.map((product, index) => (
        <ProductCard key={product.id || product.code} product={product} index={index} />
      ))}
    </div>
  );
}
