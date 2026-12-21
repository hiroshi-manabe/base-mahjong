"""Fit small decision models to locally simulated public seat histories."""
import json
import math
import sys
from pathlib import Path

import numpy as np
import torch
from torch import nn
from torch.nn import functional as F

# Keep training off the browser's critical path. No external runtime,
# game events, feature tables or per-seat identifiers go in the export.
torch.set_num_threads(1)
torch.set_num_interop_threads(1)
torch.manual_seed(4)
data_dir, destination = map(Path, sys.argv[1:])
counts = json.loads((data_dir / "counts.json").read_text())


def load(name):
    info = counts[name]
    table = np.memmap(data_dir / (name + ".f32"), mode="c", dtype=np.float32,
                      shape=(info["rows"], info["width"]))
    # Columns 0-3 hold the example number, wall seed, chosen flag and
    # candidate index. Both rotations of a seed stay together.
    start = np.flatnonzero(table[:, 3] == 0)
    assert len(start) == info["examples"]
    # Neither parity (cast) nor seed mod 3 (seat grouping) is fixed.
    held_out = table[start, 1].astype(np.int64) % 11 == 0
    train = torch.from_numpy(np.flatnonzero(~held_out))
    valid = torch.from_numpy(np.flatnonzero(held_out))
    assert len(train) and len(valid)
    print(name, "train", len(train), "validation", len(valid), flush=True)
    return table, train, valid


def vector(x):
    return [round(float(v), 5) for v in x.detach().flatten()]


def fit_binary(name):
    table, train, valid = load(name)
    x = torch.from_numpy(table[:, 4:]).double()
    y = torch.from_numpy(table[:, 2]).double()
    x = torch.cat((x, torch.ones((len(y), 1), dtype=x.dtype)), dim=1)
    w = torch.zeros(x.shape[1], dtype=x.dtype, requires_grad=True)
    optimizer = torch.optim.LBFGS([w], max_iter=220, line_search_fn="strong_wolfe")

    def closure():
        optimizer.zero_grad()
        loss = F.binary_cross_entropy_with_logits(x[train] @ w, y[train], reduction="sum")
        loss = loss + 0.8 * w[:-1].square().sum()
        loss.backward()
        return loss

    optimizer.step(closure)
    with torch.no_grad():
        picked = x[valid] @ w > 0
        wanted = y[valid] > 0
        tp = (picked & wanted).sum().item()
        print(name, "chosen", picked.sum().item(), "expected", wanted.sum().item(), "matched", tp)
    return vector(w)


HIDDEN = 64
BATCH = 256
EPOCHS = 24


class Rank(nn.Module):
    # Shared weights for every legal cut. The maximum over all candidates
    # provides context without using the order of the tiles in the hand.
    def __init__(self, width):
        super().__init__()
        self.local = nn.Linear(width, HIDDEN)
        self.compare = nn.Linear(HIDDEN * 2, HIDDEN // 2)
        self.out = nn.Linear(HIDDEN // 2, 1, bias=False)

    def forward(self, x, mask):
        h = self.local(x).relu().masked_fill(mask.unsqueeze(-1), 0)
        best = h.amax(1, keepdim=True).expand_as(h)
        shared = torch.cat((h, best), dim=-1)
        score = self.out(self.compare(shared).relu()).squeeze(-1)
        return score.masked_fill(mask, -100.)


def fit_discards():
    table, train, valid = load("discards")
    target = table[table[:, 2] == 1, 3].astype(np.int64)
    assert len(target) == len(train) + len(valid)
    choice = torch.from_numpy(target)
    # Each decision has a variable number of legal actions, up to 14.
    index = np.full((len(target), 14), -1, np.int32)
    index[table[:, 0].astype(int), table[:, 3].astype(int)] = np.arange(len(table))
    rows = torch.from_numpy(index)
    features = torch.from_numpy(table[:, 4:])
    net = Rank(features.shape[1])
    optimizer = torch.optim.AdamW(net.parameters(), lr=0.005, weight_decay=0.01)
    schedule = torch.optim.lr_scheduler.OneCycleLR(
        optimizer, 0.006, total_steps=math.ceil(len(train) / BATCH) * EPOCHS,
        pct_start=0.12, div_factor=4)

    def run(indices, training):
        total, correct = 0., 0
        for batch in indices.split(BATCH):
            ids = rows[batch]
            actual = choice[batch]
            with torch.set_grad_enabled(training):
                score = net(features[ids], ids < 0)
                loss = F.cross_entropy(score, actual)
                if training:
                    optimizer.zero_grad(set_to_none=True)
                    loss.backward()
                    nn.utils.clip_grad_norm_(net.parameters(), 5)
                    optimizer.step()
                    schedule.step()
            total += float(loss.detach()) * len(batch)
            correct += int((score.argmax(1) == actual).sum())
        return total / len(indices), correct / len(indices)

    best_loss = math.inf
    for epoch in range(EPOCHS):
        loss, hit = run(train[torch.randperm(len(train))], True)
        error, accuracy = run(valid, False)
        if error < best_loss:
            best_loss = error
            weights = [vector(w) for w in net.state_dict().values()]
        print(f"{epoch+1}: train {loss:.4f} {hit:.2%} validation {error:.4f} {accuracy:.2%}", flush=True)
    return weights


parameters = {
    "hidden": HIDDEN,
    "calls": fit_binary("calls"),
    "riichi": fit_binary("riichi"),
    "discards": fit_discards(),
}
with destination.open("x") as out:
    json.dump(parameters, out, allow_nan=False, separators=(",", ":"))
    out.write("\n")
