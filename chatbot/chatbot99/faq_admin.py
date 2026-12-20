"""Kebijakan 99 Cloth. Nomor mengikuti daftar FAQ yang diberikan admin."""
import re

from nlp import preprocess

ADMIN_WHATSAPP = "https://wa.me/6281943312279"
DEPOSIT_PERCENT = 70
MINIMUM = 12
EXTRA_SIZE = 10000
EXTRA_LABEL = f"Rp{EXTRA_SIZE:,}".replace(",", ".")

ANSWERS = {
    1: "Kami membuat kaos, polo, kemeja, jaket, hoodie, seragam kerja dan sekolah, jersey, lanyard, ID Card, dan produk lainnya. Kirim jenis produk, jumlah, serta referensi desain ke admin untuk mendapat penawaran.",
    2: f"Minimal order {MINIMUM} pcs per desain atau model. Ukuran boleh dicampur, termasuk S sampai 5XL dan ukuran custom. Untuk sampel satuan, konsultasikan dulu dengan admin.",
    3: ("1. Ketik ‘pesan’ di chatbot website. Isi produk, bahan, jumlah, ukuran, jadwal, nama dan nomor WhatsApp. Periksa ringkasan lalu pilih Setuju.\n"
        "2. Buka WhatsApp admin, kirim kode, ringkasan dan referensi desain. Admin memberi penawaran harga dan estimasi waktu.\n"
        f"3. Jika cocok, bayar DP {DEPOSIT_PERCENT}% dan kirim buktinya agar pesanan masuk antrean.\n"
        "4. Periksa dan setujui mockup sebelum produksi.\n"
        "5. Pantau status di dashboard pembeli. Setelah selesai, lunasi pesanan sebelum pengiriman atau pengambilan."),
    4: "Bisa pesan sampel satuan setelah berkonsultasi dengan admin. Biaya satu sampel mengikuti harga satuan produk yang dipesan.",
    5: "Bisa repeat order. Kami menyimpan desain dan ukuran sebelumnya. Beri tahu admin nama pemesan atau nomor pesanan lama agar datanya bisa dicek kembali.",
    6: "Harga per pcs tergantung bahan, jumlah, ukuran, serta jumlah dan jenis sablon atau bordir. Kirim rinciannya dan gambaran desain ke admin untuk penawaran, misalnya kaos Cotton Combed 30s dengan sablon satu titik.",
    7: "Ada harga khusus untuk pesanan banyak. Semakin banyak jumlahnya, semakin rendah harga per pcs. Kirim jumlah dan spesifikasi produk agar admin bisa memberi penawaran.",
    8: f"Ukuran XXL (2XL) ke atas dikenakan tambahan {EXTRA_LABEL} per pcs karena memakai lebih banyak bahan.",
    9: (f"DP sebesar {DEPOSIT_PERCENT}% dari total pesanan dibayar sebelum produksi. Pesanan masuk antrean setelah DP diterima. "
        "Produksi dimulai setelah mockup disetujui. Sisa pembayaran dilunasi saat barang selesai, sebelum dikirim atau diambil."),
    10: ("Pembayaran bisa tunai atau transfer ke rekening resmi BRI 628601047663536 a.n. AHMAD DENI SAPUTRA. "
         "Cocokkan nama penerima sebelum transfer dan kirim bukti pembayaran ke admin."),
    11: "Bisa. Kami menyediakan invoice atau faktur untuk setiap pesanan, termasuk untuk instansi dan perusahaan. Sampaikan data penagihan kepada admin.",
    12: ("Pilihan bahan kami meliputi\n"
         "• Kaos — Cotton Combed 20s, 24s, 30s, Cotton Bamboo, PE dan TC.\n"
         "• Polo — Lacoste CVC, Lacoste PE dan Pique.\n"
         "• Kemeja dan seragam — American Drill, Nagata Drill, Japan Drill dan Oxford.\n"
         "• Jaket dan hoodie — Fleece, Baby Terry, Taslan dan Parasut.\n"
         "• Jersey — Dryfit, Milano, Benzema dan Emboss.\n"
         "Stok warna dan bahan dapat berubah. Konfirmasikan ketersediaan terbaru kepada admin."),
    13: "Semakin kecil angka Cotton Combed, semakin tebal kainnya. 20s paling tebal dan kokoh, 24s ketebalannya sedang, sedangkan 30s tipis dan adem untuk kaos harian.",
    14: "Bisa melihat contoh bahan secara langsung. Hubungi admin untuk menyepakati waktu dan tempat bertemu.",
    15: "Ukuran standar tersedia dari XS sampai 5XL. Kami juga melayani ukuran anak. Sebutkan produknya untuk melihat tabel ukuran yang tersedia atau minta size chart lengkap kepada admin.",
    16: ("Bisa memakai ukuran custom, terutama untuk seragam. Kirim lingkar dada, panjang badan dan panjang lengan tiap orang dalam cm ke admin. "
         "Untuk jumlah tertentu, tim bisa datang mengukur. Syarat dan biaya disepakati bersama admin."),
    18: "Bisa. Tim desain akan membantu membuat desain. Kirim contoh atau referensi desain yang diinginkan kepada admin.",
    20: ("Kami menyediakan lima jenis sablon.\n"
         "• Plastisol — warna tajam dan awet untuk kaos komunitas atau acara.\n"
         "• Rubber — lentur dan ekonomis untuk desain sederhana.\n"
         "• DTF (Direct to Film) — detail penuh warna tanpa batas jumlah warna.\n"
         "• Polyflex — cocok untuk nama dan nomor punggung.\n"
         "• Sublimasi — cocok untuk polyester seperti jersey dengan motif full print."),
    21: "Bisa. Kami menyediakan bordir komputer untuk logo di dada, lengan, atau topi. Biayanya mengikuti ukuran dan kerumitan logo. Kirim gambar logo ke admin untuk penawaran.",
    22: "Bisa. Admin mengirim mockup yang memperlihatkan warna bahan, posisi dan ukuran sablon. Produksi baru dimulai setelah DP diterima dan kamu menyetujui mockup.",
    23: "Revisi desain gratis hingga 3 kali sebelum produksi. Setelah mockup disetujui dan produksi berjalan, desain tidak dapat diubah lagi.",
    24: "Bisa mencantumkan nama dan nomor berbeda pada setiap baju, terutama jersey dan seragam. Kirim tabel berisi nama, nomor, dan ukuran tiap orang ke admin agar tidak tertukar.",
    25: "Estimasi produksi 20–30 hari kerja setelah DP diterima dan desain disetujui. Waktu aktual bergantung pada jumlah pesanan, kerumitan desain dan antrean produksi.",
    28: "Buka dashboard pembeli di website lalu lihat status pesanan sesuai kodenya. Kamu juga bisa menanyakan progres ke admin. Kami mengirim foto atau video pada tahap penting seperti potong kain, sablon dan jahit.",
    31: "Kami melayani pengiriman ke seluruh Indonesia, termasuk luar kota dan luar pulau, melalui JNE, J&T, SiCepat, kargo, dan ekspedisi lainnya. Untuk pesanan besar kami menyarankan kargo agar lebih hemat.",
    32: "Ongkos kirim gratis untuk tujuan di Pulau Jawa. Untuk luar Jawa, kirim alamat tujuan ke admin agar ongkir dapat dikonfirmasi.",
    34: "Nomor resi dikirim setelah barang diserahkan ke ekspedisi. Kamu dapat menggunakannya untuk melacak paket.",
    35: "Jika paket rusak atau hilang, hubungi admin untuk dibantu mengajukan klaim ke ekspedisi. Kami menyarankan asuransi pengiriman, terutama untuk pesanan bernilai besar.",
}

# Pertanyaan khusus didahulukan agar kata umum seperti harga, desain dan kirim
# tidak menutupi pertanyaan tentang biaya ukuran, revisi, atau klaim.
RULES = [
    (35, "pengiriman", r"rusak|hilang|klaim|asuransi|paket sobek"),
    (34, "pengiriman", r"resi\w*|lacak paket|tracking paket"),
    (32, "pengiriman", r"ongkir\w*|(?:ongkos|biaya|tarif|gratis|free) (?:pengiriman|kirim|antar)|bebas ongkos"),
    (28, "admin", r"progres+|memantau|pantau|status (?:order|pesanan)\w*|cek pesanan|sudah sampai tahap|update pesanan|proses pesanan saya"),
    (5, "cara_order", r"repeat order|reorder|(?:order|pesan|pemesanan) (?:lagi|ulang)|desain (?:pesanan )?(?:lama|yang sama)"),
    (11, "dp", r"invoice|faktur|nota pembayaran"),
    (10, "dp", r"rekening\w*|nomor rek|no rek|transfer|tunai|cash|qris|(?:metode|cara|opsi|pilihan) (?:bayar|pembayaran)\w*|(?:bayar|pembayaran)\w* (?:bisa )?(?:lewat|pakai|melalui|via|ke mana|kemana|dengan apa)"),
    (9, "dp", r"sistem pembayaran|pelunasan\w*|uang muka|down payment|dp(?:nya)?|bayar\w* kapan"),
    (8, "harga", r"(?:xxl|[2-5]xl|x{3,5}l|jumbo|(?:ukuran|size) besar).*(?:biaya|tambah\w*|mahal|harga|kena|bayar|surcharge)|(?:biaya|harga|tambah\w*|kena|bayar).*(?:xxl|[2-5]xl|x{3,5}l|jumbo|(?:ukuran|size) besar)"),
    (7, "harga", r"harga (?:khusus|grosir|partai)|grosir|diskon\w*|potongan harga|(?:banyak|jumlah besar|partai besar).*(?:murah|harga|potongan)|harga.*(?:jumlah banyak|partai besar)"),
    (14, "bahan", r"(?:contoh|sampel|sample|swatch) (?:bahan|kain)|lihat bahan (?:dulu|langsung)"),
    (4, "minimum", r"sampel\w*|sample\w*|(?:pesan|bikin|buat|beli|order) (?:\w+ )?satuan|eceran|(?:satu|1) (?:pcs|buah|potong)(?: saja| aja| doang)?"),
    (2, "minimum", r"minimal (?:order|jumlah|pesan\w*|pembelian|beli|bikin|berapa|pcs)|minimum (?:order|pemesanan)|moq|paling sedikit|(?:ukuran|size) (?:boleh )?(?:di)?campur"),
    (24, "desain", r"(?:nama|nomor|nomer) (?:dan |atau )?(?:nomor |nomer )?(?:punggung |yang )?(?:berbeda|beda|masing)|nama dan nomor|nomor punggung|custom nama"),
    (23, "desain", r"revisi\w*|(?:ubah|ganti|mengubah) (?:desain|design|mockup)|desain.*(?:diubah|diganti)"),
    (18, "desain", r"(?:belum|tidak|tanpa|blom) (?:punya |ada |memiliki )?(?:desain|design)|(?:bantu\w*|dibantu).*desain|desain.*(?:dibantu|bantu)"),
    (25, "pengerjaan", r"berapa lama.*(?:produksi|pengerjaan|jahit|dibuat|pesanan jadi)|(?:lama|waktu|durasi|estimasi) (?:proses )?(?:produksi|pengerjaan)|(?:pengerjaan|produksi).*berapa (?:hari|minggu|lama)"),
    (22, "desain", r"mock ?up|pratinjau|preview|(?:lihat|melihat|cek|acc) (?:contoh )?(?:desain|design)\w*|desain.*sebelum (?:produksi|diproduksi)"),
    (21, "desain", r"bordir\w*|sulam komputer"),
    (20, "desain", r"jenis sablon|sablon\w* (?:apa|mana|ada|yang|tersedia)|plastisol|rubber|dtf|polyflex|sublimasi|pilihan sablon"),
    (12, "bahan", r"^bahan apa saja yang tersedia$|^apa saja bahan yang tersedia$|^pilihan bahan apa saja$"),
    (13, "bahan", r"(?:beda\w*|perbedaan|bagus\w*|tebal\w*|tipis|apa itu|maksud\w*|banding\w*).*(?:20s|24s|30s)|(?:20s|24s|30s).*(?:20s|24s|30s|beda\w*|tebal\w*|tipis|artinya)"),
    (16, "ukuran", r"(?:ukuran|size) (?:custom|khusus|sendiri|sesuai badan)|custom (?:size|ukuran)|ukur badan|datang mengukur"),
    (15, "ukuran", r"ukuran (?:standar|anak|yang tersedia|apa saja yang tersedia)|size anak|(?:ukuran|size) (?:apa saja|apa aja|tersedia)$"),
    (3, "cara_order", r"cara (?:pesan\w*|order\w*|memesan)|(?:prosedur|alur|tahapan) (?:order|pemesanan|pesan)"),
    (1, "produk", r"produksi apa|produk apa|(?:jual|melayani|buat|bikin) apa saja|apa saja yang bisa (?:dibuat|dipesan)|apa saja produk\w*"),
    (31, "pengiriman", r"luar (?:kota|pulau|jawa)|ekspedisi|jasa kirim|kargo|pengiriman\w*|(?:kirim|dikirim) ke|kurir|jne|sicepat"),
    (6, "harga", r"harga\w*|pricelist|price list|biaya per pcs|berapaan (?:per|satu)"),
]


def find_faq(text):
    norm = preprocess(text)
    for number, topic, pattern in RULES:
        if re.search(r"\b(?:" + pattern + r")\b", norm):
            return number, "tanya_" + topic
    return None
