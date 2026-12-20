"""Integrasi Gemini untuk penyusunan ulang jawaban FAQ Chatbot 99 Cloth.

Modul ini tidak mengendalikan alur pesanan. Jawaban dari Knowledge Base tetap
menjadi sumber fakta; Gemini hanya membantu menyampaikan jawaban secara natural.
"""

import logging
import os
import re
from functools import lru_cache

from dotenv import load_dotenv
from google import genai

# Membaca .env saat dijalankan secara lokal. Di Render, gunakan Environment Variables.
load_dotenv()

logger = logging.getLogger(__name__)

# Hanya intent informasi umum yang aman untuk diparafrasekan oleh Gemini.
# Harga, DP, pengiriman, tenggat, dan keputusan transaksi tetap memakai jawaban lokal.
GENERATIVE_FAQ_INTENTS = {
    "tanya_bahan",
    "tanya_ukuran",
    "tanya_cara_order",
    "tanya_rekomendasi",
    "tanya_produk",
}


def _is_enabled() -> bool:
    return os.getenv("GEMINI_ENABLED", "true").strip().lower() in {"1", "true", "yes", "on"}


@lru_cache(maxsize=1)
def _get_client(api_key: str):
    """Membuat satu client Gemini dan menggunakannya kembali."""
    return genai.Client(api_key=api_key)


def _remove_contact_details(text: str) -> str:
    """Mengurangi risiko mengirim nomor telepon atau email dari pertanyaan."""
    text = re.sub(r"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}", "[email disamarkan]", text)
    text = re.sub(r"(?<!\w)(?:\+?62|0)\d[\d\s().-]{6,}\d", "[nomor kontak disamarkan]", text)
    return text.strip()


def generate_faq_reply(question: str, intent: str, factual_answer: str) -> str:
    """Parafrasekan satu jawaban FAQ dengan Gemini; fallback ke jawaban lokal."""
    if intent not in GENERATIVE_FAQ_INTENTS:
        return factual_answer

    if not _is_enabled():
        return factual_answer

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return factual_answer

    model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
    if not model:
        return factual_answer

    safe_question = _remove_contact_details(question)

    prompt = f"""
Kamu adalah asisten layanan pelanggan Konveksi 99.

Tugas: susun ulang jawaban faktual yang diberikan menjadi balasan Bahasa Indonesia
kepada pelanggan yang terdengar natural, ramah, singkat, dan mudah dipahami.

Aturan wajib:
1. Jawaban faktual di bawah adalah satu-satunya sumber informasi.
2. Jangan menambahkan fakta, klaim, rekomendasi, harga, kebijakan, atau ketersediaan baru.
3. Pertahankan semua nama produk, nama bahan, ukuran, angka, satuan, dan ketentuan persis.
4. Jangan mengubah atau menghilangkan informasi yang menyatakan bahwa sesuatu perlu dikonfirmasi admin.
5. Jika jawaban faktual tidak cukup untuk menjawab pertanyaan, sampaikan keterbatasan itu dan arahkan pelanggan untuk konfirmasi admin.
6. Jangan menyebut bahwa kamu adalah Gemini atau model AI.
7. Berikan hanya balasan untuk pelanggan, tanpa judul atau penjelasan proses.

Intent: {intent}
Pertanyaan pelanggan: {safe_question}
Jawaban faktual dari sistem Konveksi 99:
{factual_answer}
""".strip()

    try:
        client = _get_client(api_key)
        interaction = client.interactions.create(
            model=model,
            input=prompt,
            store=False,
            timeout=12,
        )

        generated = (interaction.output_text or "").strip()
        if not generated:
            logger.warning("Gemini mengembalikan jawaban kosong; memakai jawaban Knowledge Base.")
            return factual_answer

        # Batasi hasil yang terlalu panjang atau tidak wajar untuk balasan chatbot.
        if len(generated) > 1200:
            logger.warning("Jawaban Gemini terlalu panjang; memakai jawaban Knowledge Base.")
            return factual_answer

        return generated

    except Exception as exc:
        # Jangan mencetak API Key atau isi request ke log.
        logger.warning("Pemanggilan Gemini gagal (%s); memakai jawaban Knowledge Base.", type(exc).__name__)
        return factual_answer
