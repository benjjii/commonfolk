"""From the repo root, in an isolated Python 3.14 environment:
python -m pip install -r training/requirements.txt
python training/sources.py training/raw
python training/fit.py training/raw

The estimators see categorical states only. Enumerating all possible inputs lets
the browser use exact fitted probabilities without shipping a Python runtime.
"""
import json
import sys
import warnings
from itertools import chain
from pathlib import Path

import numpy as np
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.exceptions import ConvergenceWarning
from sklearn.neural_network import MLPClassifier
from threadpoolctl import threadpool_limits

from records import Record, Role, band, colombia, contributions, dictator_means, frankfurt, gipo, mit
from sources import verify

ROOT = Path(__file__).resolve().parents[1]
TRAIN = ("colombia11", "learning")
TEST = ("colombia14", "validation", "gipo", "frankfurt")
ROLES: tuple[Role, ...] = ("given", "sent", "returned", "contributed")
MODELS = ("conditional", "boosted", "network")


def state(row: Record) -> int:
    # Protocol flag separates the five-person game from settings with varying rules.
    varied = row.study in ("learning", "validation", "gipo")
    return int(varied) * 30 + row.previous * 5 + row.signal


def features(states: np.ndarray) -> np.ndarray:
    return np.column_stack((np.eye(6)[states // 5 % 6], np.eye(5)[states % 5], states // 30))


def train(rows: list[Record], role: Role) -> tuple[dict[str, np.ndarray], np.ndarray]:
    states = np.array([state(r) for r in rows])
    y = np.array([band(r.share) for r in rows])
    grid = np.arange(60 if role == "contributed" else 30)
    counts = np.zeros((len(grid), 5))
    np.add.at(counts, (states, y), 1)
    totals = counts.reshape(-1, 30, 5).sum(axis=1)
    base = (totals / totals.sum(axis=1, keepdims=True))[grid // 30]
    # A prior with the weight of twenty decisions controls variance in rare states.
    conditional = (counts + 20 * base) / (counts.sum(axis=1, keepdims=True) + 20)
    fitted = {"pooled": base, "conditional": conditional}
    shares = np.array([r.share for r in rows])
    amounts = np.bincount(y, weights=shares) / np.bincount(y)
    if role == "given":
        # Every one-shot giver sees the same state. No covariate supports a separate fit.
        return {"pooled": base, **{name: base for name in MODELS}}, amounts
    estimators = {
        "boosted": GradientBoostingClassifier(n_estimators=40, learning_rate=.1, max_depth=2,
                                              min_samples_leaf=10, random_state=42),
        "network": MLPClassifier(hidden_layer_sizes=(12,), activation="tanh", solver="lbfgs",
                                 alpha=1.0, max_iter=2000, random_state=42),
    }
    for name, model in estimators.items():
        model.fit(features(states), y)
        np.testing.assert_array_equal(model.classes_, np.arange(5))
        fitted[name] = model.predict_proba(features(grid))
    return fitted, amounts


def evaluate(test: list[Record], tables: dict[str, np.ndarray]) -> dict[str, float]:
    truth = np.eye(5)[[band(row.share) for row in test]]
    index = [state(row) for row in test]
    return {name: float(np.mean(np.sum((table[index] - truth) ** 2, axis=1)))
            for name, table in tables.items()}


def run(folder: Path) -> str:
    verify(folder)
    learning, validation = mit(folder, "learning"), mit(folder, "validation")
    for key in (0, 2):
        if {m[key] for m in learning} & {m[key] for m in validation}:
            raise ValueError("MIT learning and validation share a game or player key")
    records = list(chain(colombia(folder), frankfurt(folder), gipo(folder),
                         contributions("learning", learning, 20), contributions("validation", validation, 20)))
    scores = []
    policies = {}
    for role in ROLES:
        train_rows = [r for r in records if r.study in TRAIN and r.role == role]
        tables, amounts = train(train_rows, role)
        for table in tables.values():
            np.testing.assert_allclose(table.sum(axis=1), 1)
            if np.min(table) < 0:
                raise ValueError(f"Negative probability for {role}")
        for study in TEST:
            test = [r for r in records if r.study == study and r.role == role]
            if test:
                scores.append({"study": study, "role": role, "n": len(test),
                               "loss": evaluate(test, tables)})
        policies[role] = {"n": len(train_rows), "amounts": amounts.tolist(),
                          **{k: tables[k][:30].tolist() for k in MODELS}}
    dg = dictator_means(folder)
    given = [r.share for r in records if r.study == "colombia11" and r.role == "given"]
    summary = {"n": len(dg), "mean": np.mean(dg), "predicted": np.mean(given),
               "mae": np.mean(np.abs(np.array(dg) - np.mean(given)))}
    return json.dumps({"policies": policies, "scores": scores, "dictator": summary},
                      allow_nan=False, separators=(",", ":")) + "\n"


if __name__ == "__main__":
    warnings.simplefilter("error", ConvergenceWarning)
    with threadpool_limits(limits=1):
        output = run(Path(sys.argv[1]))
    (ROOT / "src" / "fitted.json").write_text(output, encoding="utf8")
    print(json.loads(output)["scores"])
