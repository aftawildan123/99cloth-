"""Jalankan dari direktori yang memuat train.py dan folder data."""
import csv
import io
from collections import Counter
from contextlib import redirect_stdout
from pathlib import Path

import joblib
from sklearn.metrics import accuracy_score, classification_report, f1_score
from threadpoolctl import threadpool_limits

import train

DATA = Path("data")
OUTPUT = Path("hasil")


def main():
    OUTPUT.mkdir(exist_ok=True)
    test_file = DATA / "uji_140.csv"
    test, labels = train.load_data(test_file)
    assert len(set(test)) == len(test) == 140
    assert set(Counter(labels).values()) == {10}
    with test_file.open(encoding="utf8") as f:
        raw = list(csv.DictReader(f))
    original, original_labels = train.load_data(DATA / "intents_352.csv")
    results = []
    report = io.StringIO()
    for size, filename in [(352, "intents_352.csv"), (1400, "intents.csv")]:
        x, y = train.load_data(DATA / filename)
        assert len(x) == len(set(x)) == size and set(y) == set(labels)
        assert x[:352] == original and y[:352] == original_labels
        train.check_test_data(x, test)
        if size == 1400:
            assert set(Counter(y).values()) == {100}
        with redirect_stdout(report):
            model = train.fit_model(x, y, verbose=True)
        predicted = model.predict(test)
        correct = sum(a == b for a, b in zip(labels, predicted))
        print(size, correct, accuracy_score(labels, predicted), f1_score(labels, predicted, average="macro"))
        print(f"Uji {size}: {correct}/140 benar", file=report)
        print(classification_report(labels, predicted, digits=4, zero_division=0), file=report)
        for row, prediction in zip(raw, predicted):
            row[f"prediksi_{size}"] = prediction
        results.append(predicted)
        if size == 1400:
            joblib.dump(model, "model.joblib", compress=3)
            assert (joblib.load("model.joblib").predict(test) == predicted).all()
    print(Counter((a == t, b == t) for a, b, t in zip(*results, labels)))
    (OUTPUT / "evaluasi.txt").write_text(report.getvalue(), encoding="utf8")
    with (OUTPUT / "prediksi.csv").open("w", newline="", encoding="utf8") as f:
        writer = csv.DictWriter(f, fieldnames=list(raw[0]))
        writer.writeheader()
        writer.writerows(raw)


if __name__ == "__main__":
    with threadpool_limits(limits=1):
        main()
