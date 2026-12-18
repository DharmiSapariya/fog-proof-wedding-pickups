import json
from pathlib import Path

from state import StateVersionConflict, read_state, write_state

from .responses import respond


def handler(event, context):
    seed = json.loads(Path(__file__).parents[1].joinpath("seed.json").read_text())
    current_state = read_state()
    expected_version = current_state["version"] if current_state else None
    try:
        write_state(seed, expected_version)
    except StateVersionConflict as error:
        return respond({"error": str(error)}, 409)
    return respond({"status": "reset"})
