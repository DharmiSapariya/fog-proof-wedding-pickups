import json
import re

from state import StateVersionConflict, read_state, write_state

from .responses import respond


def handler(event, context):
    try:
        body = event.get("body", {})
        if isinstance(body, str):
            body = json.loads(body)
    except (TypeError, ValueError):
        return respond({"error": "Request body must be a JSON object"}, 400)
    if not isinstance(body, dict):
        return respond({"error": "Request body must be a JSON object"}, 400)

    train_number = body.get("trainNumber")
    if not isinstance(train_number, str) or not (
        re.fullmatch(r"[0-9]{5}", train_number) or train_number.startswith("DEMO")
    ):
        return respond(
            {"error": "trainNumber must be five digits or start with DEMO"}, 400
        )

    date = body.get("date")
    if not isinstance(date, str) or not re.fullmatch(
        r"[0-9]{4}-[0-9]{2}-[0-9]{2}", date
    ):
        return respond({"error": "date must be in YYYY-MM-DD format"}, 400)

    state = read_state()
    if state is None:
        return respond({"error": "Unknown guest"}, 404)

    guest_id = (event.get("pathParameters") or {}).get("id")
    guests = [dict(guest) for guest in state.get("guests", [])]
    guest = next((guest for guest in guests if guest.get("id") == guest_id), None)
    if guest is None:
        return respond({"error": "Unknown guest"}, 404)

    guest["trainNumber"] = train_number
    guest["trainDate"] = date
    updated_state = dict(state)
    updated_state["guests"] = guests
    try:
        write_state(updated_state, state["version"])
    except StateVersionConflict as error:
        return respond({"error": str(error)}, 409)

    return respond(
        {"status": "saved", "guestId": guest_id, "trainNumber": train_number}
    )
