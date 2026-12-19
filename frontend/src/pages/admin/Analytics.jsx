import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import StatsCard from '../../components/admin/StatsCard';
import { apiFetch, getAdminToken } from '../../lib/api';
import { formatDate, formatRupiah } from '../../lib/format';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function buildQuery(params) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      sp.set(k, String(v));
    }
  });
  return sp.toString();
}

export default function Analytics() {
  const [filters, setFilters] = useState({
    origin: 'semua',
    year: '',
    month: '',
    product: '',
    tipe: '',
    ketepatan: '',
  });
  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [summaryError, setSummaryError] = useState('');

  const [chartView, setChartView] = useState('lintas');
  const [chartMetric, setChartMetric] = useState('orders');
  const [chartYear, setChartYear] = useState('');
  const [showMonthlyTable, setShowMonthlyTable] = useState(false);

  const [tableState, setTableState] = useState({
    search: '',
    quality: '',
    page: 1,
    perPage: 20,
  });
  const [datasetPage, setDatasetPage] = useState(null);
  const [loadingTable, setLoadingTable] = useState(true);
  const [tableError, setTableError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [anonymizeExport, setAnonymizeExport] = useState(false);

  const exportMenuRef = useRef(null);
  const tableSectionRef = useRef(null);

  useEffect(() => {
    if (!exportMenuOpen) return undefined;
    const handleClickOutside = (e) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) {
        setExportMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setExportMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [exportMenuOpen]);

  const fetchSummary = useCallback(async () => {
    setLoadingSummary(true);
    setSummaryError('');
    try {
      const qs = buildQuery({ ...filters, include_live: 1 });
      const res = await apiFetch(`/api/admin/analytics/summary?${qs}`);
      setSummary(res);
      const years = res?.filter_options?.years || [];
      setChartYear((prev) => {
        if (filters.year) return String(filters.year);
        if (prev && years.map(String).includes(String(prev))) return prev;
        return years.length > 0 ? String(years[years.length - 1]) : '';
      });
    } catch (err) {
      setSummaryError(err?.message || 'Gagal memuat ringkasan analitik.');
    } finally {
      setLoadingSummary(false);
    }
  }, [filters]);

  const fetchDataset = useCallback(async () => {
    setLoadingTable(true);
    setTableError('');
    try {
      const qs = buildQuery({
        ...filters,
        search: tableState.search,
        quality: tableState.quality,
        page: tableState.page,
        per_page: tableState.perPage,
      });
      const res = await apiFetch(`/api/admin/dataset?${qs}`);
      setDatasetPage(res);
    } catch (err) {
      setTableError(err?.message || 'Gagal memuat tabel dataset.');
    } finally {
      setLoadingTable(false);
    }
  }, [filters, tableState]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  useEffect(() => {
    fetchDataset();
  }, [fetchDataset]);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setTableState((prev) => ({ ...prev, page: 1 }));
  };

  const handleRefresh = () => {
    fetchSummary();
    fetchDataset();
  };

  const handleExportCsv = async (type = 'dataset') => {
    setExporting(true);
    setExportMenuOpen(false);
    try {
      const token = getAdminToken();
      const qs = buildQuery({
        origin: filters.origin,
        year: filters.year,
        month: filters.month,
        product: filters.product,
        tipe: filters.tipe,
        ketepatan: filters.ketepatan,
        search: tableState.search,
        quality: tableState.quality,
        type,
        anonymize: anonymizeExport ? 1 : '',
      });
      const res = await fetch(`/api/admin/dataset/export?${qs}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Gagal mengunduh CSV.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      if (type === 'orders') {
        a.download = 'order_final.csv';
      } else if (type === 'items') {
        a.download = 'order_item_final.csv';
      } else {
        a.download = `dataset-99cloth-${filters.origin}.csv`;
      }
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setTableError(err?.message || 'Gagal mengunduh file CSV.');
    } finally {
      setExporting(false);
    }
  };

  const focusQualityRows = (qualityType) => {
    setTableState((prev) => ({ ...prev, quality: qualityType, page: 1 }));
    tableSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const monthlySeries = useMemo(() => {
    const raw = summary?.per_bulan || [];
    const targetYear = filters.year ? Number(filters.year) : Number(chartYear);
    const filtered = targetYear ? raw.filter((item) => item.year === targetYear) : raw;
    if (!targetYear) return raw.slice(-12);

    const byMonth = new Map(filtered.map((item) => [item.month, item]));
    return MONTH_NAMES.map((label, idx) => {
      const m = idx + 1;
      const found = byMonth.get(m);
      return {
        label,
        year: targetYear,
        month: m,
        orders: found?.orders || 0,
        pcs: found?.pcs || 0,
        omzet: found?.omzet || 0,
      };
    });
  }, [summary, filters.year, chartYear]);

  const yearlySeries = useMemo(() => summary?.per_tahun || [], [summary]);

  // Deret bulanan kontinu lintas tahun (bulan tanpa catatan diberi null agar tampil sebagai jeda)
  const continuousMonthlySeries = useMemo(() => {
    const raw = summary?.per_bulan || [];
    if (raw.length === 0) return [];
    const sorted = [...raw].sort((a, b) => (a.year - b.year) || (a.month - b.month));
    const start = sorted[0];
    const end = sorted[sorted.length - 1];
    const byYm = new Map(sorted.map((item) => [`${item.year}-${item.month}`, item]));

    const points = [];
    let y = start.year;
    let m = start.month;
    while (y < end.year || (y === end.year && m <= end.month)) {
      const found = byYm.get(`${y}-${m}`);
      points.push({
        key: `${y}-${String(m).padStart(2, '0')}`,
        label: `${MONTH_NAMES[m - 1]} ${y}`,
        shortLabel: m === 1 ? String(y) : '',
        year: y,
        month: m,
        orders: found ? found.orders : null,
        pcs: found ? found.pcs : null,
        omzet: found ? found.omzet : null,
      });
      m++;
      if (m > 12) {
        m = 1;
        y++;
      }
    }
    return points;
  }, [summary]);

  const totals = summary?.totals || { unique_orders: 0, total_pcs: 0, omzet: 0, avg_order_value: 0, total_dp: 0 };
  const ketepatan = summary?.ketepatan || {
    tepat_waktu: 0,
    terlambat: 0,
    total_orders: 0,
    persen_tepat_waktu: 0,
  };
  const durasi = summary?.durasi || { rata_rata: 0, median: 0, min: 0, maks: 0, distribusi: [] };
  const pesananTerlama = summary?.pesanan_terlama || [];
  const perProduk = summary?.per_produk || [];
  const tipeCustomer = summary?.tipe_customer || [];
  const pelangganTeratas = summary?.pelanggan_teratas || [];
  const kualitasData = summary?.kualitas_data || { mismatch_count: 0, missing_unit_price_count: 0 };
  const filterOptions = summary?.filter_options || {
    years: [],
    months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    products: [],
    tipes: ['BEM', 'HMP', 'Lainnya'],
    ketepatan: ['Tepat waktu', 'Terlambat'],
  };

  const lastUpdatedText = useMemo(() => {
    if (!summary?.last_updated) return '-';
    try {
      return new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(summary.last_updated));
    } catch {
      return summary.last_updated;
    }
  }, [summary]);

  const activeTimeSeries =
    chartView === 'bulan' ? monthlySeries : chartView === 'tahun' ? yearlySeries : continuousMonthlySeries;
  const maxSeriesValue = Math.max(
    1,
    ...activeTimeSeries.map((d) => (chartMetric === 'omzet' ? (d.omzet ?? 0) : (d.orders ?? 0)))
  );
  const formatCompactRp = (val) => `Rp${(Number(val || 0) / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  const maxProductPcs = Math.max(1, ...perProduk.map((p) => p.pcs || 0));
  const maxDurationCount = Math.max(1, ...(durasi.distribusi || []).map((d) => d.count || 0));
  const totalTipeOrders = Math.max(1, tipeCustomer.reduce((acc, item) => acc + item.orders, 0));

  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const tepatOffset = ringCircumference * (1 - (ketepatan.persen_tepat_waktu || 0) / 100);

  return (
    <div className="space-y-6">
      {/* Header & Aksi */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-3xl tracking-wide text-text">ANALITIK DATASET HIDUP</h2>
            {(filters.origin === 'historis' || filters.origin === 'semua') && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-md border border-line bg-surface font-mono text-xs uppercase tracking-widest text-accent">
                Data historis contoh
              </span>
            )}
          </div>
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            Terakhir diperbarui: {lastUpdatedText}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loadingSummary || loadingTable}
            className="btn btn-ghost min-h-[44px] px-5 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider"
          >
            Muat ulang
          </button>
          <div ref={exportMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setExportMenuOpen((v) => !v)}
              disabled={exporting}
              aria-expanded={exportMenuOpen}
              aria-haspopup="menu"
              className="btn btn-primary min-h-[44px] px-5 py-2.5 rounded-full text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2"
            >
              <span>{exporting ? 'Mengunduh...' : 'Unduh CSV'}</span>
              <span aria-hidden="true" className="text-[10px]">▾</span>
            </button>

            {exportMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-72 rounded-xl border border-line bg-surface shadow-lg p-2 z-30 space-y-1"
              >
                <label className="flex items-start gap-2.5 px-3 py-2 rounded-lg bg-bg cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={anonymizeExport}
                    onChange={(e) => setAnonymizeExport(e.target.checked)}
                    className="mt-0.5 accent-accent"
                  />
                  <span className="text-xs leading-snug text-text">
                    <span className="font-semibold block">Samarkan nama pelanggan</span>
                    <span className="text-muted">Disarankan saat unggah ke dashboard DS/Streamlit.</span>
                  </span>
                </label>

                <div className="border-t border-line my-1" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportCsv('orders')}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-bg transition-colors cursor-pointer"
                >
                  <p className="font-mono text-xs font-bold text-text">order_final.csv</p>
                  <p className="text-xs text-muted">1 baris per pesanan · format Streamlit DS (,)</p>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportCsv('items')}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-bg transition-colors cursor-pointer"
                >
                  <p className="font-mono text-xs font-bold text-text">order_item_final.csv</p>
                  <p className="text-xs text-muted">1 baris per item · format Streamlit DS (,)</p>
                </button>

                <div className="border-t border-line my-1" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportCsv('dataset')}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-bg transition-colors cursor-pointer"
                >
                  <p className="font-mono text-xs font-bold text-text">dataset_final.csv</p>
                  <p className="text-xs text-muted">Gabungan pesanan &amp; item · format Excel (;)</p>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <section aria-label="Filter analitik" className="rounded-xl border border-line bg-surface p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <div>
            <label htmlFor="filter-origin" className="block font-mono text-xs uppercase tracking-widest text-muted mb-1.5">
              Sumber Data
            </label>
            <select
              id="filter-origin"
              value={filters.origin}
              onChange={(e) => handleFilterChange('origin', e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-line bg-bg px-3 text-sm text-text focus:outline-none focus:border-accent"
            >
              <option value="semua">Gabungan (Historis + Aktif)</option>
              <option value="historis">Historis</option>
              <option value="aktif">Aktif</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-year" className="block font-mono text-xs uppercase tracking-widest text-muted mb-1.5">
              Tahun
            </label>
            <select
              id="filter-year"
              value={filters.year}
              onChange={(e) => handleFilterChange('year', e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-line bg-bg px-3 text-sm text-text focus:outline-none focus:border-accent"
            >
              <option value="">Semua Tahun</option>
              {filterOptions.years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-month" className="block font-mono text-xs uppercase tracking-widest text-muted mb-1.5">
              Bulan
            </label>
            <select
              id="filter-month"
              value={filters.month}
              onChange={(e) => handleFilterChange('month', e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-line bg-bg px-3 text-sm text-text focus:outline-none focus:border-accent"
            >
              <option value="">Semua Bulan</option>
              {MONTH_NAMES.map((name, idx) => (
                <option key={name} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-product" className="block font-mono text-xs uppercase tracking-widest text-muted mb-1.5">
              Produk
            </label>
            <select
              id="filter-product"
              value={filters.product}
              onChange={(e) => handleFilterChange('product', e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-line bg-bg px-3 text-sm text-text focus:outline-none focus:border-accent"
            >
              <option value="">Semua Produk</option>
              {filterOptions.products.map((p) => (
                <option key={p.product_type} value={p.product_type}>
                  {p.produk_label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-ketepatan" className="block font-mono text-xs uppercase tracking-widest text-muted mb-1.5">
              Ketepatan Waktu
            </label>
            <select
              id="filter-ketepatan"
              value={filters.ketepatan}
              onChange={(e) => handleFilterChange('ketepatan', e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-line bg-bg px-3 text-sm text-text focus:outline-none focus:border-accent"
            >
              <option value="">Semua Status</option>
              {(filterOptions.ketepatan || ['Tepat waktu', 'Terlambat']).map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-tipe" className="block font-mono text-xs uppercase tracking-widest text-muted mb-1.5">
              Tipe Pelanggan
            </label>
            <select
              id="filter-tipe"
              value={filters.tipe}
              onChange={(e) => handleFilterChange('tipe', e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-line bg-bg px-3 text-sm text-text focus:outline-none focus:border-accent"
            >
              <option value="">Semua Tipe</option>
              {(filterOptions.tipes || ['BEM', 'HMP', 'Lainnya']).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {summaryError && (
        <div role="alert" className="rounded-xl border border-accent bg-surface p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-text">{summaryError}</p>
          <button
            type="button"
            onClick={fetchSummary}
            className="btn btn-primary min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider"
          >
            Coba lagi
          </button>
        </div>
      )}

      {loadingSummary ? (
        <div className="py-12 text-center font-mono text-xs uppercase tracking-widest text-muted">
          Memuat analitik dataset...
        </div>
      ) : (
        <>
          {/* 6 Kartu Ringkas (sesuai KPI DS) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <StatsCard label="Total Pesanan" value={totals.unique_orders.toLocaleString('id-ID')} />
            <StatsCard label="Total Pcs" value={`${totals.total_pcs.toLocaleString('id-ID')} pcs`} accent="text-accent" />
            <StatsCard label="Total Omzet" value={formatRupiah(totals.omzet)} />
            <StatsCard label="Rata-rata Transaksi" value={formatRupiah(totals.avg_order_value ?? 0)} />
            <StatsCard label="Tepat Waktu (%)" value={`${ketepatan.persen_tepat_waktu}%`} />
            <StatsCard label="Rata-rata Durasi" value={`${durasi.rata_rata} hari`} />
          </div>

          {/* Grafik 1: Tren Pesanan & Omzet (Lintas Tahun / Per Bulan / Per Tahun) */}
          <section className="rounded-xl border border-line bg-surface p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl tracking-wide text-text">
                  TREN {chartMetric === 'omzet' ? 'NILAI TRANSAKSI' : 'JUMLAH PESANAN'}{' '}
                  {chartView === 'bulan' ? 'PER BULAN' : chartView === 'tahun' ? 'PER TAHUN' : 'LINTAS TAHUN (BULANAN)'}
                </h3>
                {(chartView === 'tahun' || chartView === 'lintas') && (
                  <p className="font-mono text-xs uppercase tracking-wider text-muted mt-0.5">
                    Catatan: Tahun 2025 tidak ada data; data historis 2026 tercatat s.d. 30 Okt 2026.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {chartView === 'bulan' && !filters.year && filterOptions.years.length > 0 && (
                  <select
                    aria-label="Pilih tahun grafik bulanan"
                    value={chartYear}
                    onChange={(e) => setChartYear(e.target.value)}
                    className="min-h-[40px] rounded-full border border-line bg-bg px-3 text-xs font-mono text-text focus:outline-none focus:border-accent"
                  >
                    {filterOptions.years.map((y) => (
                      <option key={y} value={y}>
                        Tahun {y}
                      </option>
                    ))}
                  </select>
                )}
                <div className="inline-flex rounded-full border border-line bg-bg p-0.5">
                  <button
                    type="button"
                    onClick={() => setChartMetric('orders')}
                    className={`min-h-[34px] px-3 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      chartMetric === 'orders' ? 'bg-text text-surface' : 'text-muted hover:text-text'
                    }`}
                  >
                    Pesanan
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMetric('omzet')}
                    className={`min-h-[34px] px-3 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      chartMetric === 'omzet' ? 'bg-text text-surface' : 'text-muted hover:text-text'
                    }`}
                  >
                    Omzet (Rp)
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setChartView('lintas')}
                  className={`btn min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider ${
                    chartView === 'lintas' ? 'btn-primary' : 'btn-ghost'
                  }`}
                >
                  Lintas Tahun
                </button>
                <button
                  type="button"
                  onClick={() => setChartView('bulan')}
                  className={`btn min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider ${
                    chartView === 'bulan' ? 'btn-primary' : 'btn-ghost'
                  }`}
                >
                  Per Bulan
                </button>
                <button
                  type="button"
                  onClick={() => setChartView('tahun')}
                  className={`btn min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider ${
                    chartView === 'tahun' ? 'btn-primary' : 'btn-ghost'
                  }`}
                >
                  Per Tahun
                </button>
                <button
                  type="button"
                  onClick={() => setShowMonthlyTable((v) => !v)}
                  className="btn btn-ghost min-h-[40px] px-3 py-1.5 rounded-full font-mono text-xs uppercase tracking-wider"
                >
                  {showMonthlyTable ? 'Sembunyikan tabel' : 'Lihat tabel data'}
                </button>
              </div>
            </div>

            {activeTimeSeries.length === 0 ? (
              <p className="py-8 text-center font-mono text-xs uppercase tracking-widest text-muted">
                Tidak ada data pada filter ini.
              </p>
            ) : chartView === 'lintas' || (chartView === 'tahun' && chartMetric === 'orders') ? (
              (() => {
                const step = chartView === 'lintas' ? Math.max(12, Math.min(24, Math.floor(960 / Math.max(activeTimeSeries.length, 1)))) : 88;
                const padLeft = 28;
                const padRight = 28;
                const chartW = Math.max(640, padLeft + padRight + Math.max(activeTimeSeries.length - 1, 1) * step);
                const chartH = 220;
                const plotTop = 28;
                const plotBottom = 175;
                const plotH = plotBottom - plotTop;

                const segments = [];
                let current = [];
                const points = activeTimeSeries.map((d, idx) => {
                  const val = chartMetric === 'omzet' ? d.omzet : d.orders;
                  const x = padLeft + idx * step;
                  if (val === null || val === undefined) {
                    if (current.length > 0) {
                      segments.push(current);
                      current = [];
                    }
                    return { d, x, y: null, val: null };
                  }
                  const y = plotBottom - (val / maxSeriesValue) * plotH;
                  current.push(`${x},${y}`);
                  return { d, x, y, val };
                });
                if (current.length > 0) segments.push(current);

                return (
                  <div className="overflow-x-auto">
                    <svg
                      role="img"
                      aria-label={`Grafik garis tren ${chartMetric === 'omzet' ? 'omzet' : 'jumlah pesanan'}`}
                      viewBox={`0 0 ${chartW} ${chartH}`}
                      className="w-full min-w-[600px] h-56"
                    >
                      <line x1={padLeft} y1={plotBottom} x2={chartW - padRight} y2={plotBottom} stroke="var(--color-line)" strokeWidth="1" />
                      {segments.map((seg, si) => (
                        <polyline
                          key={si}
                          fill="none"
                          stroke="var(--color-accent)"
                          strokeWidth="2.2"
                          strokeLinejoin="round"
                          strokeLinecap="round"
                          points={seg.join(' ')}
                        />
                      ))}
                      {points.map(({ d, x, y, val }) => {
                        const xLabel = chartView === 'tahun' ? String(d.year) : d.shortLabel;
                        return (
                          <g key={chartView === 'tahun' ? d.year : d.key}>
                            {y !== null && (
                              <>
                                <title>{`${chartView === 'tahun' ? d.year : d.label}: ${d.orders} pesanan, ${d.pcs} pcs, ${formatRupiah(d.omzet)}`}</title>
                                <circle cx={x} cy={y} r={chartView === 'tahun' ? 5 : 3.2} fill="var(--color-accent)" />
                                {chartView === 'tahun' && (
                                  <text
                                    x={x}
                                    y={y - 10}
                                    textAnchor="middle"
                                    fill="var(--color-text)"
                                    fontSize="11"
                                    fontFamily="var(--font-mono)"
                                  >
                                    {val}
                                  </text>
                                )}
                              </>
                            )}
                            {xLabel && (
                              <text
                                x={x}
                                y="198"
                                textAnchor="middle"
                                fill="var(--color-text)"
                                fontSize="11"
                                fontFamily="var(--font-mono)"
                              >
                                {xLabel}
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </svg>
                    {chartView === 'lintas' && (
                      <p className="font-mono text-[11px] text-muted mt-1">
                        Jeda garis menandakan bulan tanpa catatan pesanan.
                      </p>
                    )}
                  </div>
                );
              })()
            ) : (
              <div className="overflow-x-auto">
                <svg
                  role="img"
                  aria-label={`Grafik batang ${chartMetric === 'omzet' ? 'omzet' : 'jumlah pesanan'} ${chartView === 'bulan' ? 'per bulan' : 'per tahun'}`}
                  viewBox={`0 0 ${Math.max(activeTimeSeries.length * (chartView === 'tahun' ? 86 : 58), 520)} 220`}
                  className="w-full min-w-[480px] h-56"
                >
                  {activeTimeSeries.map((d, idx) => {
                    const val = chartMetric === 'omzet' ? (d.omzet || 0) : (d.orders || 0);
                    const slot = chartView === 'tahun' ? 86 : 58;
                    const barW = chartView === 'tahun' ? 44 : 28;
                    const barHeight = Math.max(val > 0 ? 6 : 2, Math.round((val / maxSeriesValue) * 140));
                    const x = idx * slot + (slot - barW) / 2;
                    const y = 172 - barHeight;
                    const xLabel = chartView === 'bulan' ? d.label : String(d.year);
                    const topLabel = val > 0
                      ? (chartMetric === 'omzet' && chartView === 'tahun' ? formatCompactRp(val) : (chartMetric === 'orders' ? String(val) : String(d.orders || '')))
                      : '';
                    return (
                      <g key={xLabel}>
                        <title>{`${xLabel}: ${d.orders} pesanan, ${d.pcs} pcs, ${formatRupiah(d.omzet)}`}</title>
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={barHeight}
                          rx="2"
                          fill={val > 0 ? 'var(--color-accent)' : 'var(--color-line)'}
                        />
                        <text
                          x={x + barW / 2}
                          y={y - 7}
                          textAnchor="middle"
                          fill="var(--color-muted)"
                          fontSize="10"
                          fontFamily="var(--font-mono)"
                        >
                          {topLabel}
                        </text>
                        <text
                          x={x + barW / 2}
                          y="196"
                          textAnchor="middle"
                          fill="var(--color-text)"
                          fontSize="12"
                          fontFamily="var(--font-mono)"
                        >
                          {xLabel}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}

            {showMonthlyTable && activeTimeSeries.length > 0 && (
              <div className="overflow-x-auto border-t border-line pt-3">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-line font-mono text-xs uppercase tracking-wider text-muted">
                      <th className="py-2 pr-3">{chartView === 'tahun' ? 'Tahun' : 'Bulan'}</th>
                      <th className="py-2 pr-3">Pesanan</th>
                      <th className="py-2 pr-3">Total Pcs</th>
                      <th className="py-2">Omzet</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeTimeSeries.filter((d) => d.orders !== null).map((d) => (
                      <tr key={chartView === 'tahun' ? d.year : `${d.year}-${d.month}`} className="border-b border-line/60">
                        <td className="py-2 pr-3 font-medium text-text">{chartView === 'tahun' ? d.year : (chartView === 'lintas' ? d.label : `${d.label} ${d.year}`)}</td>
                        <td className="py-2 pr-3 text-text">{d.orders}</td>
                        <td className="py-2 pr-3 text-text">{(d.pcs ?? 0).toLocaleString('id-ID')}</td>
                        <td className="py-2 text-text">{formatRupiah(d.omzet ?? 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Grid Grafik 2 & 3: Produk Terlaris + Ketepatan Waktu */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <section className="lg:col-span-2 rounded-xl border border-line bg-surface p-5 space-y-4">
              <h3 className="font-display text-2xl tracking-wide text-text">PRODUK TERLARIS (PCS &amp; OMZET)</h3>
              {perProduk.length === 0 ? (
                <p className="py-6 text-center font-mono text-xs uppercase tracking-widest text-muted">
                  Belum ada data produk.
                </p>
              ) : (
                <div className="space-y-3" role="region" aria-label="Grafik produk terlaris">
                  {perProduk.map((item) => {
                    const pct = Math.max(4, Math.round((item.pcs / maxProductPcs) * 100));
                    return (
                      <div key={item.product_type} className="space-y-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                          <span className="font-semibold text-text">
                            {item.produk_label}{' '}
                            <span className="font-mono text-xs text-muted">({item.orders} order)</span>
                          </span>
                          <span className="font-mono text-xs text-muted">
                            {item.pcs.toLocaleString('id-ID')} pcs · {formatRupiah(item.omzet)}
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-sm bg-bg overflow-hidden">
                          <div
                            className="h-full bg-accent transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Ketepatan Waktu */}
            <section className="rounded-xl border border-line bg-surface p-5 space-y-4 flex flex-col justify-between">
              <h3 className="font-display text-2xl tracking-wide text-text">KETEPATAN WAKTU</h3>
              <div className="flex items-center justify-center py-2">
                <svg
                  role="img"
                  aria-label={`Ketepatan waktu: ${ketepatan.persen_tepat_waktu}% tepat waktu`}
                  width="120"
                  height="120"
                  viewBox="0 0 120 120"
                >
                  <circle
                    cx="60"
                    cy="60"
                    r={ringRadius}
                    fill="none"
                    stroke="var(--color-line)"
                    strokeWidth="12"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r={ringRadius}
                    fill="none"
                    stroke="var(--color-accent)"
                    strokeWidth="12"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={tepatOffset}
                    strokeLinecap="round"
                    transform="rotate(-90 60 60)"
                  />
                  <text
                    x="60"
                    y="64"
                    textAnchor="middle"
                    fill="var(--color-text)"
                    fontSize="18"
                    fontWeight="700"
                    fontFamily="var(--font-mono)"
                  >
                    {ketepatan.persen_tepat_waktu}%
                  </text>
                </svg>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-line">
                <div>
                  <p className="font-mono text-xs uppercase tracking-widest text-muted">Tepat Waktu</p>
                  <p className="font-display text-2xl text-accent">{ketepatan.tepat_waktu}</p>
                </div>
                <div>
                  <p className="font-mono text-xs uppercase tracking-widest text-muted">Terlambat</p>
                  <p className="font-display text-2xl text-text">{ketepatan.terlambat}</p>
                </div>
              </div>
            </section>
          </div>

          {/* Grid Grafik 4 & 5: Komposisi Pelanggan + Distribusi Durasi */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-xl border border-line bg-surface p-5 space-y-4">
              <h3 className="font-display text-2xl tracking-wide text-text">KOMPOSISI PELANGGAN</h3>
              {tipeCustomer.length === 0 ? (
                <p className="py-6 text-center font-mono text-xs uppercase tracking-widest text-muted">
                  Belum ada data tipe pelanggan.
                </p>
              ) : (
                <div className="space-y-4" role="region" aria-label="Komposisi pelanggan BEM, HMP, dan Lainnya">
                  <div className="h-4 w-full rounded-sm overflow-hidden flex bg-bg border border-line">
                    {tipeCustomer.map((t, i) => {
                      const widthPct = (t.orders / totalTipeOrders) * 100;
                      const barColor =
                        i === 0 ? 'bg-accent' : i === 1 ? 'bg-text' : 'bg-muted';
                      return (
                        <div
                          key={t.tipe}
                          className={barColor}
                          style={{ width: `${widthPct}%` }}
                          title={`${t.tipe}: ${t.orders} pesanan`}
                        />
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {tipeCustomer.map((t) => (
                      <div key={t.tipe} className="rounded-lg border border-line bg-bg p-3">
                        <p className="font-mono text-xs uppercase tracking-widest text-muted">{t.tipe}</p>
                        <p className="font-display text-2xl text-text mt-1">{t.orders} order</p>
                        <p className="font-mono text-xs text-muted mt-0.5">
                          {t.pcs.toLocaleString('id-ID')} pcs · {formatRupiah(t.omzet)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {pelangganTeratas.length > 0 && (
                <div className="pt-3 border-t border-line">
                  <p className="font-mono text-xs uppercase tracking-widest text-muted mb-2">
                    10 Pelanggan Teratas (Berdasarkan Omzet)
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-line font-mono text-xs uppercase tracking-wider text-muted">
                          <th className="py-1.5 pr-2">Pelanggan</th>
                          <th className="py-1.5 pr-2">Tipe</th>
                          <th className="py-1.5 pr-2">Order</th>
                          <th className="py-1.5">Omzet</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pelangganTeratas.map((c) => (
                          <tr key={c.customer_name} className="border-b border-line/50">
                            <td className="py-1.5 pr-2 font-medium text-text">{c.customer_name}</td>
                            <td className="py-1.5 pr-2 font-mono text-xs text-muted">{c.tipe_customer}</td>
                            <td className="py-1.5 pr-2 text-text">{c.orders}</td>
                            <td className="py-1.5 text-text">{formatRupiah(c.omzet)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>

            {/* Distribusi Durasi Pengerjaan */}
            <section className="rounded-xl border border-line bg-surface p-5 space-y-4">
              <h3 className="font-display text-2xl tracking-wide text-text">DISTRIBUSI DURASI PENGERJAAN</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg border border-line bg-bg p-3">
                  <p className="font-mono text-xs uppercase tracking-widest text-muted">Rata-rata</p>
                  <p className="font-display text-2xl text-accent mt-1">{durasi.rata_rata} hari</p>
                </div>
                <div className="rounded-lg border border-line bg-bg p-3">
                  <p className="font-mono text-xs uppercase tracking-widest text-muted">Median</p>
                  <p className="font-display text-2xl text-text mt-1">{durasi.median} hari</p>
                </div>
                <div className="rounded-lg border border-line bg-bg p-3">
                  <p className="font-mono text-xs uppercase tracking-widest text-muted">Terpendek</p>
                  <p className="font-display text-2xl text-text mt-1">{durasi.min ?? 0} hari</p>
                </div>
                <div className="rounded-lg border border-line bg-bg p-3">
                  <p className="font-mono text-xs uppercase tracking-widest text-muted">Maksimal</p>
                  <p className="font-display text-2xl text-text mt-1">{durasi.maks} hari</p>
                </div>
              </div>

              <div className="space-y-3 pt-2" role="region" aria-label="Distribusi durasi pengerjaan">
                {(durasi.distribusi || []).map((bucket) => {
                  const pct = bucket.count > 0 ? Math.max(4, Math.round((bucket.count / maxDurationCount) * 100)) : 0;
                  return (
                    <div key={bucket.bucket} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-mono text-text">{bucket.label}</span>
                        <span className="font-mono text-muted">{bucket.count} pesanan</span>
                      </div>
                      <div className="h-3 w-full rounded-sm bg-bg overflow-hidden">
                        <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {pesananTerlama.length > 0 && (
                <div className="pt-3 border-t border-line">
                  <p className="font-mono text-xs uppercase tracking-widest text-muted mb-2">
                    10 Pesanan dengan Durasi Terlama
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-line font-mono text-xs uppercase tracking-wider text-muted">
                          <th className="py-1.5 pr-2">Kode</th>
                          <th className="py-1.5 pr-2">Tanggal</th>
                          <th className="py-1.5 pr-2">Durasi</th>
                          <th className="py-1.5">Ketepatan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pesananTerlama.map((p) => (
                          <tr key={p.order_code} className="border-b border-line/50">
                            <td className="py-1.5 pr-2 font-mono text-xs font-semibold text-text whitespace-nowrap">{p.order_code}</td>
                            <td className="py-1.5 pr-2 text-xs text-muted whitespace-nowrap">{formatDate(p.order_date)}</td>
                            <td className="py-1.5 pr-2 font-mono text-xs text-text whitespace-nowrap">{p.durasi_pengerjaan} hari</td>
                            <td className="py-1.5 text-xs">
                              <span className={p.status_ketepatan === 'Tepat waktu' ? 'text-text' : 'text-accent font-semibold'}>
                                {p.status_ketepatan}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Panel Kualitas Data */}
          <section className="rounded-xl border border-line bg-surface p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl tracking-wide text-text">KUALITAS DATA</h3>
                <p className="text-xs text-muted mt-0.5">
                  Klik salah satu indikator untuk memfilter baris dataset terkait di bawah.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => focusQualityRows('missing_price')}
                  className="btn btn-ghost min-h-[44px] px-4 py-2 rounded-full text-xs font-mono"
                >
                  Tanpa harga satuan: {kualitasData.missing_unit_price_count} baris
                </button>
                <button
                  type="button"
                  onClick={() => focusQualityRows('mismatch')}
                  className="btn btn-ghost min-h-[44px] px-4 py-2 rounded-full text-xs font-mono"
                >
                  Total tidak cocok: {kualitasData.mismatch_count} baris
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      {/* Tabel Dataset Berpaginasi */}
      <section ref={tableSectionRef} className="rounded-xl border border-line bg-surface p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl tracking-wide text-text">DAFTAR BARIS DATASET</h3>
            <p className="font-mono text-xs uppercase tracking-wider text-muted">
              Total baris cocok: {(datasetPage?.total ?? 0).toLocaleString('id-ID')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {tableState.quality && (
              <button
                type="button"
                onClick={() => setTableState((prev) => ({ ...prev, quality: '', page: 1 }))}
                className="btn btn-primary min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider"
              >
                Reset filter kualitas ({tableState.quality === 'mismatch' ? 'Tidak cocok' : 'Tanpa harga'}) ✕
              </button>
            )}
            <input
              type="search"
              aria-label="Cari nama pelanggan atau kode pesanan"
              placeholder="Cari pelanggan atau kode..."
              value={tableState.search}
              onChange={(e) => setTableState((prev) => ({ ...prev, search: e.target.value, page: 1 }))}
              className="min-h-[44px] w-full sm:w-64 rounded-full border border-line bg-bg px-4 text-sm text-text placeholder:text-muted focus:outline-none focus:border-accent"
            />
          </div>
        </div>

        {tableError && (
          <div role="alert" className="rounded-lg border border-accent bg-bg p-3 text-xs text-text">
            {tableError}
          </div>
        )}

        {loadingTable ? (
          <div className="py-10 text-center font-mono text-xs uppercase tracking-widest text-muted">
            Memuat baris dataset...
          </div>
        ) : !datasetPage?.data?.length ? (
          <div className="py-10 text-center font-mono text-xs uppercase tracking-widest text-muted">
            Tidak ada baris dataset yang sesuai filter.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line font-mono text-xs uppercase tracking-wider text-muted">
                    <th className="py-2.5 pr-3">Sumber</th>
                    <th className="py-2.5 pr-3">Kode</th>
                    <th className="py-2.5 pr-3">Tanggal</th>
                    <th className="py-2.5 pr-3">Pelanggan</th>
                    <th className="py-2.5 pr-3">Produk</th>
                    <th className="py-2.5 pr-3">Ukuran</th>
                    <th className="py-2.5 pr-3">Qty</th>
                    <th className="py-2.5 pr-3">Total Bayar</th>
                    <th className="py-2.5 pr-3">Ketepatan</th>
                    <th className="py-2.5">Cocok</th>
                  </tr>
                </thead>
                <tbody>
                  {datasetPage.data.map((row) => (
                    <tr key={row.id} className="border-b border-line/60 hover:bg-bg/60">
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded font-mono text-xs uppercase ${
                            row.origin === 'aktif'
                              ? 'bg-accent text-accent-ink font-semibold'
                              : 'bg-bg border border-line text-muted'
                          }`}
                        >
                          {row.origin}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-text whitespace-nowrap">{row.order_code}</td>
                      <td className="py-2.5 pr-3 text-muted whitespace-nowrap">{formatDate(row.order_date)}</td>
                      <td className="py-2.5 pr-3 text-text">{row.customer_name}</td>
                      <td className="py-2.5 pr-3 text-text">
                        {row.produk_label} <span className="text-muted">({row.material})</span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-text">{row.size || '-'}</td>
                      <td className="py-2.5 pr-3 text-text">{row.quantity}</td>
                      <td className="py-2.5 pr-3 text-text whitespace-nowrap">{formatRupiah(row.total_payment)}</td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <span className={row.status_ketepatan === 'Tepat waktu' ? 'text-text' : 'text-accent'}>
                          {row.status_ketepatan}
                        </span>
                      </td>
                      <td className="py-2.5 font-mono text-xs">
                        {row.is_match ? 'Ya' : 'Tidak'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
              <p className="font-mono text-xs uppercase tracking-wider text-muted">
                Halaman {datasetPage.current_page} dari {datasetPage.last_page}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={datasetPage.current_page <= 1}
                  onClick={() => setTableState((prev) => ({ ...prev, page: prev.page - 1 }))}
                  className="btn btn-ghost min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={datasetPage.current_page >= datasetPage.last_page}
                  onClick={() => setTableState((prev) => ({ ...prev, page: prev.page + 1 }))}
                  className="btn btn-ghost min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
