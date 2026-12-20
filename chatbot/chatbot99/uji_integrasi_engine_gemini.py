"""Uji routing integrasi Gemini di engine tanpa mengirim request ke Gemini."""
from unittest.mock import patch

import engine


def main() -> None:
    session = engine.new_session()

    def fake_generate(question: str, intent: str, factual_answer: str) -> str:
        print(f"Gemini dipanggil untuk intent: {intent}")
        return "[HASIL GENERATIF UJI] " + factual_answer

    with patch("engine.generate_faq_reply", side_effect=fake_generate) as mocked:
        # Intent yang diizinkan: harus melewati fungsi generatif.
        answer = engine.answer_questions(
            session,
            [("Bahan apa saja untuk kaos?", "tanya_bahan", 0.99)],
        )
        assert "[HASIL GENERATIF UJI]" in answer
        assert mocked.call_count == 1

        # Intent harga bukan target generatif: tetap menggunakan jawaban lokal.
        mocked.reset_mock()
        answer = engine.answer_questions(
            session,
            [("Berapa harga kaos?", "tanya_harga", 0.99)],
        )
        assert "[HASIL GENERATIF UJI]" not in answer
        assert mocked.call_count == 0

    print("BERHASIL: routing FAQ generatif dan FAQ lokal berjalan sesuai aturan.")


if __name__ == "__main__":
    main()
