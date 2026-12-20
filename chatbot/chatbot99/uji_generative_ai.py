"""Uji mandiri helper Generative AI sebelum dihubungkan ke engine.py."""

from generative_ai import generate_faq_reply


def main() -> None:
    question = "Bahan apa yang cocok untuk kaos kegiatan olahraga?"
    intent = "tanya_rekomendasi"
    factual_answer = (
        "Pilihan bahan kaos: Cotton Combed 24s, Cotton Combed 30s, dan Polyester. "
        "Admin perlu membantu mengonfirmasi kecocokan bahan dengan kebutuhan pelanggan."
    )

    print("Pertanyaan:", question)
    print("\nJawaban dasar Knowledge Base:")
    print(factual_answer)

    result = generate_faq_reply(question, intent, factual_answer)

    print("\nJawaban setelah proses Generative AI (atau fallback):")
    print(result)
    print("\nUji selesai. Bandingkan hasil dengan jawaban dasar dan pastikan faktanya tidak berubah.")


if __name__ == "__main__":
    main()
