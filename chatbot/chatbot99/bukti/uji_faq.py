"""Uji HTTP untuk 28 FAQ admin dengan satu sesi per skenario."""
import json
import os
from urllib.request import Request, urlopen
from uuid import uuid4

QUESTIONS = {
    1: ("Bisa pesan di sini untuk produksi apa saja?", "polo"),
    2: ("Minimal order berapa pcs?", "12 pcs"),
    3: ("Bagaimana cara pesannya?", "dashboard"),
    4: ("Bisa pesan satuan atau untuk sampel saja?", "sampel"),
    5: ("Apakah bisa repeat order dengan desain yang sama?", "nomor pesanan lama"),
    6: ("Harganya berapa per pcs?", "30s"),
    7: ("Apakah ada harga khusus untuk jumlah banyak?", "harga khusus"),
    8: ("Apakah ukuran besar ada tambahan biaya?", "10.000"),
    9: ("Sistem pembayarannya bagaimana?", "70%"),
    10: ("Pembayaran bisa lewat apa saja?", "BRI"),
    11: ("Apakah bisa minta invoice atau faktur?", "invoice"),
    12: ("Bahan apa saja yang tersedia?", "Lacoste"),
    13: ("Apa beda Cotton Combed 20s, 24s, dan 30s?", "tebal"),
    14: ("Bisa lihat contoh bahan dulu?", "bertemu"),
    15: ("Ukuran yang tersedia apa saja?", "5XL"),
    16: ("Bisa pakai ukuran custom?", "lingkar dada"),
    18: ("Saya belum punya desain, bisa dibantu?", "referensi"),
    20: ("Jenis sablon apa saja yang tersedia?", "Polyflex"),
    21: ("Bisa bordir juga?", "bordir komputer"),
    22: ("Apakah saya dapat melihat desainnya dulu sebelum diproduksi?", "mockup"),
    23: ("Berapa kali boleh revisi desain?", "3 kali"),
    24: ("Bisa tambah nama dan nomor berbeda di setiap baju?", "tabel"),
    25: ("Berapa lama proses produksinya?", "20–30"),
    28: ("Bagaimana cara memantau progres pesanan saya?", "dashboard"),
    31: ("Bisa kirim ke luar kota atau luar pulau?", "JNE"),
    32: ("Ongkos kirim ditanggung siapa?", "gratis"),
    34: ("Apakah dapat nomor resi?", "ekspedisi"),
    35: ("Bagaimana jika paket rusak atau hilang di ekspedisi?", "klaim"),
}


def main():
    url = os.getenv("CHATBOT_BASE_URL", "http://127.0.0.1:8000").rstrip("/") + "/chat"
    headers = {"Content-Type": "application/json"}
    if os.getenv("KONVEKSI99_API_KEY"):
        headers["Authorization"] = "Bearer " + os.environ["KONVEKSI99_API_KEY"]
    for number, (text, expected) in QUESTIONS.items():
        body = json.dumps({"session_id": uuid4().hex, "text": text}).encode()
        with urlopen(Request(url, data=body, headers=headers), timeout=90) as response:
            data = json.load(response)
        assert expected.casefold() in data["reply"].casefold(), (number, data)
        assert data["handoff"]["url"].split("?")[0] == "https://wa.me/6281943312279", number
    print(f"{len(QUESTIONS)} FAQ lulus.")


if __name__ == "__main__":
    main()
