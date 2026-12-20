"""Smoke test Gemini Developer API untuk project Chatbot 99 Cloth.

Jalankan dari folder project setelah membuat file .env berisi:
GEMINI_API_KEY=API_KEY_ANDA
GEMINI_MODEL=gemini-3.5-flash-lite
"""

import os
import sys

from dotenv import load_dotenv
from google import genai


def main() -> int:
    load_dotenv()

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()

    if not api_key:
        print("ERROR: GEMINI_API_KEY belum ditemukan.")
        print("Buat file .env di folder project dan isi GEMINI_API_KEY.")
        return 1

    client = None
    try:
        client = genai.Client(api_key=api_key)
        response = client.interactions.create(
            model=model,
            input=(
                "Balas tepat dengan satu kalimat berbahasa Indonesia: "
                "Koneksi Gemini API Konveksi 99 berhasil."
            ),
        )

        answer = (response.output_text or "").strip()
        if not answer:
            print("ERROR: API merespons, tetapi tidak mengembalikan teks.")
            return 1

        print("BERHASIL: Gemini API dapat dihubungi.")
        print(f"Model yang diminta: {model}")
        print(f"Respons Gemini: {answer}")
        return 0

    except Exception as exc:
        print("GAGAL: Pengujian Gemini API belum berhasil.")
        print(f"Jenis error: {type(exc).__name__}")
        print(f"Detail: {exc}")
        print("Jangan kirim atau menempelkan API Key ke laporan/chat.")
        return 1

    finally:
        if client is not None:
            client.close()


if __name__ == "__main__":
    sys.exit(main())
