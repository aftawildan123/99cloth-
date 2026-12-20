"""Klien backend untuk uji API chatbot dengan pesan sintetis."""
import json
import os
import sys
from datetime import datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from uuid import uuid4


def main():
    base = os.environ["CHATBOT_BASE_URL"].rstrip("/")
    parsed = urlsplit(base)
    local = parsed.hostname in {"127.0.0.1", "localhost"}
    if parsed.scheme != "https" and not (local and parsed.scheme == "http"):
        sys.exit("Gunakan HTTPS untuk layanan jarak jauh.")
    if parsed.username or parsed.password or parsed.query or parsed.fragment:
        sys.exit("Gunakan URL dasar tanpa kredensial, query atau fragmen.")
    token = os.getenv("KONVEKSI99_API_KEY")
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    session = uuid4().hex
    messages = ["mau pesan 30 kaos dan 20 ID Card", "cotton combed"]
    results = []
    for text in messages:
        body = json.dumps({"session_id": session, "text": text}).encode()
        request = Request(base + "/chat", data=body, headers=headers, method="POST")
        with urlopen(request, timeout=90) as response:
            payload = json.load(response)
            items = (payload.get("draft") or {}).get("items", [])
            products = {item["product_code"]: item["quantity"] for item in items}
            if response.status != 200 or len(items) != 2 or products != {"KAOS": 30, "ID_CARD": 20}:
                sys.exit("Respons tidak sesuai dengan dua item yang diharapkan.")
            shirt = next(item for item in items if item["product_code"] == "KAOS")
            if len(results) == 1 and shirt.get("material_code") != "COTTON_COMBED":
                sys.exit("Bahan kaos pada giliran kedua belum sesuai.")
            results.append({"text": text, "http": response.status, "produk": products,
                            "bahan_kaos": shirt.get("material_code"), "state": payload.get("state")})
    print(json.dumps({"waktu_utc": datetime.now(timezone.utc).isoformat(),
                      "endpoint": base + "/chat", "hasil": results}, indent=2))


if __name__ == "__main__":
    try:
        main()
    except HTTPError as error:
        sys.exit(f"HTTP {error.code}. Periksa endpoint dan autentikasi.")
    except (URLError, TimeoutError, ValueError, KeyError) as error:
        sys.exit(f"Pengujian gagal ({type(error).__name__}). Periksa konfigurasi dan format respons.")
