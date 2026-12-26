import re
import numpy as np
from sklearn.base import BaseEstimator, TransformerMixin

# The owner's patterns for mobile, email and website, the same as in web/src/core/guess.js.
# Each must match the whole line, and they win over the trained model.
SHAPES = [(role, [re.compile(p) for p in patterns]) for role, patterns in [
    ("email", [r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}"]),
    ("phone", [r"(?:\+20|0020|0)?1[0125][0-9]{8}", r"\+?[0-9\s\-\(\)]{7,20}", r"\+[1-9][0-9]{6,14}"]),
    ("web", [r"(https?://)?(www\.)?([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(/\S*)?"]),
]]

def role_by_shape(text):
    # the reader can see a mark of the icon in front of the text
    t = re.sub(r"^(?:[^\w+(]|_)+", "", text or "").strip()
    return next((role for role, patterns in SHAPES if any(p.fullmatch(t) for p in patterns)), "")

class Shape(BaseEstimator, TransformerMixin):
    """What a line looks like and where it sits."""
    def fit(self, X, y=None): return self
    def transform(self, X):
        out = []
        for l in X:
            t = l["text"]; n = max(1, len(t)); d = sum(c.isdigit() for c in t)
            out.append([d / n, d >= 8, "@" in t, bool(re.search(r"(www\.|https?:|\.(com|net|io|org|eg)\b)", t, re.I)), "," in t,
                        min(len(t.split()), 8) / 8, min(n, 60) / 60, l["h"], l["y"], l["x"], l["h"] >= .99])
        return np.array(out, float)

def texts(X): return [l["text"] for l in X]
