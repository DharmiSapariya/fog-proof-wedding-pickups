from state import read_state

from .responses import respond


def handler(event, context):
    state = read_state()
    if state is None:
        return respond({"error": "STATE item not found; POST /demo/reset first"}, 404)
    return respond({key: value for key, value in state.items() if key != "pk"})
