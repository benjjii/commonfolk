"""Local research inputs. Run python training/sources.py DATA_DIR to fetch pinned files."""
import hashlib
import subprocess
import sys
from pathlib import Path

MIT = "https://raw.githubusercontent.com/Watts-Lab/team-comm-tools-case-study/d04e54ed4966a2167f87dbf82ed9d81e9164098b/data/raw/"
SOURCES = {
    "velez.csv": ("https://journals.plos.org/plosone/article/file?type=supplementary&id=info:doi/10.1371/journal.pone.0158878.s006", "2db072102249031a1877fa175c69bebc7a616c5e316e3c3d2d59cfb2d91d26a8"),
    "learning.pkl": (MIT + "learning_set_master_data.pkl", "cf9d169bc8d2523a94c332f705f75c8f20494605c8a06d7ed865dbc6924016c5"),
    "validation.pkl": (MIT + "validation_set_master_data.pkl", "b0fc2f315453ab5355387f36cb3b57ad0034b135680646dee28cd75e98a9e96e"),
    "gipo.csv": ("https://osf.io/download/nvu97/", "b08bebb219a4c79ddd6fb8a58263c439062fe4078287009482d9131bbfeef473"),
    "dg.xlsx": ("https://osf.io/download/bfqm9/", "3c998ce8889ca49b32b7f50344721c36bba5ed75ca00cbcc5bf6d0ab0723646d"),
    "all_apps_wide_2019-08-29.csv": ("https://osf.io/download/thsyk/", "c25fc1242f8e8fee5ee5187e0026f5a484e114b4c1730cae40374340f14f936a"),
    "all_apps_wide_2020-03-17.csv": ("https://osf.io/download/2759y/", "328eec0bb165e0a07f8abed87146014d7caeb957348040b7c103ab5f83880c8e"),
}


def verify(folder: Path) -> None:
    for name, (url, expected) in SOURCES.items():
        actual = hashlib.sha256((folder / name).read_bytes()).hexdigest()
        if actual != expected:
            raise ValueError(f"Unexpected {name} from {url}: {actual}, expected {expected}")


if __name__ == "__main__":
    target = Path(sys.argv[1])
    target.mkdir(parents=True, exist_ok=True)
    for filename, (source, _) in SOURCES.items():
        path = target / filename
        if not path.exists():
            subprocess.run(["curl", "--fail-with-body", "--location", "--retry", "3", "--remove-on-error",
                            "--max-time", "120", source, "-o", str(path)], check=True)
    verify(target)
