import csv, os, random, joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, accuracy_score
from sklearn.pipeline import Pipeline, FeatureUnion
from sklearn.preprocessing import FunctionTransformer
from model import Shape, texts
from synth import card, split

REAL_WEIGHT = 10  # one real line counts as much as 10 made-up ones; chosen on the training cards only

def real(part):
    """Labelled lines from sample cards. cards.csv is kept out of git, so without it training uses made-up lines only."""
    if not os.path.exists("cards.csv"): return []
    with open("cards.csv", encoding="utf-8-sig", newline="") as f:
        return [r | {k: float(r[k]) for k in "hxy"} for r in csv.DictReader(f) if r["split"] == part]

def lines(n, test):
    pool = split(test)
    return [l for _ in range(n) for l in card(pool)]

random.seed(7); train = lines(6000, False)
random.seed(99); test = lines(1000, True)
cards, held = real("train"), real("test")
clf = Pipeline([
    ("features", FeatureUnion([
        ("chars", Pipeline([("text", FunctionTransformer(texts)), ("tfidf", TfidfVectorizer(analyzer="char_wb", ngram_range=(1, 4), min_df=3))])),
        ("shape", Shape())])),
    ("model", LogisticRegression(C=4, max_iter=2000))])
clf.fit(train + cards, [l["role"] for l in train + cards], model__sample_weight=[1] * len(train) + [REAL_WEIGHT] * len(cards))
pred = clf.predict(test)
print(f"trained on {len(train)} made-up and {len(cards)} real lines, tested on {len(test)} synthetic lines with unseen words")
print(classification_report([l["role"] for l in test], pred, digits=3))
if held: print(f"{len(held)} lines on the held-out sample cards: {accuracy_score([l['role'] for l in held], clf.predict(held)):.1%} right")
joblib.dump(clf, "role_model.joblib", compress=3)
