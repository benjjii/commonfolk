"""Only pre-decision information enters the state. Participant keys never leave this module."""
import csv
import pickletools
from collections import Counter, defaultdict
from collections.abc import Iterator
from pathlib import Path
from typing import Literal, NamedTuple

import numpy as np
from openpyxl import load_workbook

Role = Literal["given", "sent", "returned", "contributed"]
Row = dict[str, str]
START = 5
UNKNOWN = 3


class Record(NamedTuple):
    study: str
    role: Role
    previous: int
    signal: int
    share: float


def band(value: float) -> int:
    if not 0 <= value <= 1:
        raise ValueError(f"Choice outside budget: {value}")
    return int(np.ceil(4 * value))


def comparison(delta: int) -> int:
    return 0 if delta < 0 else 1 if delta == 0 else 2


def trust(study: str, role: Role, rounds: list[tuple[int, int]], stake: int) -> Iterator[Record]:
    prior, outcome = START, UNKNOWN
    for sent, back in rounds:
        transfer = sent / stake
        share = transfer if role == "sent" else back / (stake + 3 * sent)
        signal = outcome if role == "sent" else band(transfer)
        yield Record(study, role, prior, signal, share)
        prior, outcome = band(share), comparison(back - sent)


def colombia(folder: Path) -> Iterator[Record]:
    people: dict[tuple[str, str, str, str], list[Row]] = defaultdict(list)
    with (folder / "velez.csv").open(encoding="latin1", newline="") as stream:
        for row in csv.DictReader(stream, delimiter="\t"):
            if row["medicion"] == "1" and row["participo"] != "0":
                continue
            if row["juego"] == "2" and row["ronda"] == "6":
                continue
            if row["juego"] in ("1", "2") or (row["juego"] == "3" and row["tipojugador"] == "A"):
                people[row["medicion"], row["juego"], row["tipojugador"], row["id"]].append(row)
    for (wave, game, role, _), rows in people.items():
        study = "colombia11" if wave == "0" else "colombia14"
        order = sorted(rows, key=lambda x: int(x["ronda"]))
        if [int(r["ronda"]) for r in order] != list(range(1, {"1": 16, "2": 6, "3": 2}[game])):
            raise ValueError(f"Incomplete {study} game {game}")
        if game == "3":
            yield Record(study, "given", START, UNKNOWN, int(order[0]["envioAB"]) / 60000)
        elif game == "2":
            pairs = [(int(r["envioAB"]), int(r["vueltaBA"])) for r in order]
            yield from trust(study, "sent" if role == "A" else "returned", pairs, 3000)
        else:
            prior, signal = START, UNKNOWN
            for row in order:
                amount = int(row["aporte"])
                yield Record(study, "contributed", prior, signal, amount / 1500)
                prior = band(amount / 1500)
                total = row["totalaporte"]
                signal = UNKNOWN
                if total and 0 <= int(total) - amount <= 6000:
                    signal = comparison(int(total) - 5 * amount)


def frankfurt(folder: Path) -> Iterator[Record]:
    for date in ("2019-08-29", "2020-03-17"):
        with (folder / f"all_apps_wide_{date}.csv").open(encoding="utf-8-sig", newline="") as stream:
            for row in csv.DictReader(stream):
                if int(row["participant._index_in_pages"]) < 100:
                    continue  # Same completion filter as the authors' R scripts.
                role = row["communicating_trust.1.player.id_in_group"]
                rounds = [(int(row[f"communicating_trust.{i}.group.sent_amount"]),
                           int(row[f"communicating_trust.{i}.group.sent_back_amount"])) for i in range(1, 11)]
                yield from trust("frankfurt", "sent" if role == "1" else "returned", rounds, 40)


# session, round, player, contributed units
Move = tuple[str, int, str, int]


def contributions(study: str, moves: list[Move], budget: int) -> Iterator[Record]:
    pools: dict[tuple[str, int], list[int]] = defaultdict(list)
    choices: dict[tuple[str, int, str], int] = {}
    for game, turn, person, amount in moves:
        if (game, turn, person) in choices:
            raise ValueError(f"Repeated player within {study} round {turn}")
        choices[game, turn, person] = amount
        pools[game, turn].append(amount)
    for game, turn, person, amount in moves:
        previous = choices.get((game, turn - 1, person))
        if turn > 0 and previous is None:
            continue  # No fabricated history after a missing observation.
        prior, signal = START, UNKNOWN
        if previous is not None:
            prior = band(previous / budget)
            pool = pools[game, turn - 1]
            if len(pool) > 1:
                signal = comparison(sum(pool) - len(pool) * previous)
        yield Record(study, "contributed", prior, signal, amount / budget)


def gipo(folder: Path) -> Iterator[Record]:
    with (folder / "gipo.csv").open(encoding="latin1", newline="") as stream:
        lab = [r for r in csv.DictReader(stream, delimiter=";") if r["oTree_defekt"] != "NA"]
    sizes = Counter(r["session_ID"] for r in lab)
    moves: list[Move] = []
    for row in lab:
        if any(row[k] != "0" for k in ("pilot", "second_participation", "oTree_defekt")):
            continue
        game, person = row["session_ID"], row["pers_nr"]
        if int(person) > (sizes[game] + 1) // 2:
            continue  # Game A assigns the remaining seats to punishment only.
        for i in range(4):
            cents = round(100 * float(row[f"contr{i + 1}"].replace(",", ".")))
            moves.append((game, i, person, cents))
    yield from contributions("gipo", moves, 200)


def mit(folder: Path, split: str) -> list[Move]:
    """Read literal df_rounds buffers in the two pinned Pandas exports. Never unpickle data."""
    raw = (folder / f"{split}.pkl").read_bytes()
    start = raw.index(b"df_rounds\x94")
    end = raw.index(b"df_games\x94", start)
    memo: dict[int, str] = {}
    blocks: list[bytes] = []
    keys: list[str] = []
    index = 0
    literal = None
    for op, arg, pos in pickletools.genops(raw):
        if pos >= end:
            break
        if op.name == "MEMOIZE":
            if literal is not None:
                memo[index] = literal
            index += 1
        literal = arg if op.name in {"SHORT_BINUNICODE", "BINUNICODE"} else None
        if pos < start:
            continue
        if op.name == "BINBYTES":
            blocks.append(arg)
        if len(blocks) == 2 and len(keys) < 5 * (len(blocks[0]) // 48):
            if literal is not None:
                keys.append(literal)
            elif op.name in {"BINGET", "LONG_BINGET"} and arg in memo:
                keys.append(memo[arg])
    # Float block starts with contribution. Last integer column is zero-based round_index.
    n = len(blocks[2])
    values = np.frombuffer(blocks[0], dtype="<f8").reshape(6, n)
    turns = np.frombuffer(blocks[1], dtype="<i8").reshape(-1, n)[-1]
    players, games = keys[2*n:3*n], keys[4*n:5*n]
    if len(games) != n or turns.min() != 0 or not np.isin(values[0, np.isfinite(values[0])], np.arange(21)).all():
        raise ValueError(f"Unexpected df_rounds layout in {split}")
    removed = np.frombuffer(blocks[2], dtype=np.bool_)
    moves = [(games[i], int(turns[i]), players[i], int(v)) for i, v in enumerate(values[0])
             if not removed[i] and np.isfinite(v)]
    # One validation game repeats round zero with conflicting decisions. Exclude the whole game.
    invalid = {game for (game, _, _), n in Counter(m[:3] for m in moves).items() if n > 1}
    if len(invalid) != int(split == "validation"):
        raise ValueError(f"Unexpected duplicate games in {split}")
    return [move for move in moves if move[0] not in invalid]


def dictator_means(folder: Path) -> list[float]:
    workbook = load_workbook(folder / "dg.xlsx", read_only=True, data_only=True)
    values = [float(row[7]) for row in workbook.active.values if row[5] == "standard_dg"]
    workbook.close()
    return values
