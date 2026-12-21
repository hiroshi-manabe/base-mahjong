"""Optional, local-only adapter to an independently installed Mortal-S42."""
import json
import sys
from pathlib import Path

import torch

torch.set_num_threads(1)
torch.set_num_interop_threads(1)
sys.path.insert(0, str(Path(sys.argv[1]).resolve()))
from inference import Session, load_engine

engine = load_engine("cpu")
assert not engine.is_oracle
sessions = {}


def answer(seat, events):
    if events[0]["type"] == "start_game":
        sessions[seat] = Session(engine, seat)
    session = sessions[seat]
    for event in events:
        if event["type"] == "start_kyoku":
            for i, hand in enumerate(event["tehais"]):
                if i == seat:
                    assert "?" not in hand
                else:
                    assert hand == ["?"] * 13
        if event["type"] == "tsumo" and event["actor"] != seat:
            assert event["pai"] == "?"
    # Replay all notifications since the last decision. Only the final
    # event offers this seat a choice under the referee's current rules.
    for event in events[:-1]:
        session.bot.react(json.dumps(event), can_act=False)
    action = session.react(events[-1])
    if not action:
        assert events[-1]["type"] in ("dahai", "kakan", "ankan")
        return [{"type": "none"}]
    action.pop("meta", None)
    if action["type"] != "reach":
        return [action]
    discard = session.react(action)
    assert discard["type"] == "dahai"
    discard.pop("meta", None)
    return [action, discard]


for line in sys.stdin:
    print(json.dumps(answer(**json.loads(line))), flush=True)
