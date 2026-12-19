export function formatRupiah(value) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (Number.isNaN(num)) return '—';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function toYmd(dateInput) {
  if (!dateInput) return '';
  return String(dateInput).replaceAll('-', '');
}

export function todayInputDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const ORDER_STATUS_BADGES = {
  draft: { label: 'Menunggu Konfirmasi', cls: 'bg-warning/15 text-warning border-warning/30' },
  konsultasi: { label: 'Konsultasi', cls: 'bg-info/15 text-info border-info/30' },
  menunggu_dp: { label: 'Menunggu DP', cls: 'bg-warning/15 text-warning border-warning/30' },
  desain: { label: 'Proses Desain', cls: 'bg-info/15 text-info border-info/30' },
  validasi_desain: { label: 'Validasi Desain', cls: 'bg-pink/15 text-pink border-pink/30' },
  produksi: { label: 'Produksi', cls: 'bg-navy text-white border-navy' },
  menunggu_pelunasan: { label: 'Menunggu Pelunasan', cls: 'bg-warning/15 text-warning border-warning/30' },
  selesai: { label: 'Selesai', cls: 'bg-success/15 text-success border-success/30' },
  dibatalkan: { label: 'Dibatalkan', cls: 'bg-danger/15 text-danger border-danger/30' },
};

export function getStatusBadge(status, fallbackLabel) {
  const found = ORDER_STATUS_BADGES[status];
  if (found) return found;
  return {
    label: fallbackLabel || status || '—',
    cls: 'bg-tile text-ink border-line',
  };
}

export const ORDER_STEPS_DATA = [
  {
    step: '01',
    title: 'Konsultasi',
    desc: 'Diskusikan kebutuhan model, bahan, warna, jumlah, dan target waktu pengerjaan bersama tim Surabaya.',
  },
  {
    step: '02',
    title: 'DP 60%',
    desc: 'Pembayaran uang muka sebesar 60% untuk mengunci jadwal produksi dan pengadaan bahan.',
  },
  {
    step: '03',
    title: 'Desain',
    desc: 'Tim desain menyiapkan mockup dan detail teknis (bordir/sablon, ukuran, serta warna).',
  },
  {
    step: '04',
    title: 'Validasi',
    desc: 'Anda meninjau dan menyetujui desain final sebelum masuk ke tahap pemotongan dan jahit.',
  },
  {
    step: '05',
    title: 'Produksi',
    desc: 'Proses potong, jahit, bordir/sablon, dan quality control sesuai standar Konveksi 99.',
  },
  {
    step: '06',
    title: 'Pelunasan',
    desc: 'Pesanan selesai, pelunasan 40% dilakukan, dan seragam siap diambil atau dikirim.',
  },
];
