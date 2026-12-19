import json

from plan_validation import validate_plan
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

    state = read_state()
    pending_plan = state.get("pendingPlan") if state else None
    plan_id = (event.get("pathParameters") or {}).get("id")
    if not isinstance(pending_plan, dict) or pending_plan.get("id") != plan_id:
        return respond({"error": "Plan is not the current pending plan"}, 409)

    try:
        warnings = validate_plan(body, state)
    except ValueError as error:
        return respond({"error": str(error)}, 400)

    current_trips = {
        trip["id"]: trip for trip in state["currentPlan"]["trips"]
    }
    trips = []
    for trip in body["trips"]:
        if current_trips.get(trip["id"], {}).get("status") == "started":
            trips.append(dict(current_trips[trip["id"]]))
        else:
            trips.append(
                {
                    "id": trip["id"],
                    "carId": trip["carId"],
                    "guestIds": trip["guestIds"],
                    "pickupAt": trip["pickupAt"],
                    "status": "planned",
                }
            )

    updated_pending = dict(pending_plan)
    updated_pending["trips"] = trips
    updated_pending["cabGuestIds"] = body["cabGuestIds"]
    reasons = list(updated_pending.get("reasons", []))
    if "Edited by coordinator" not in reasons:
        reasons.append("Edited by coordinator")
    updated_pending["reasons"] = reasons
    updated_pending["edited"] = True
    updated_pending.setdefault("needsReplan", False)
    updated_state = dict(state)
    updated_state["pendingPlan"] = updated_pending
    try:
        write_state(updated_state, state["version"])
    except StateVersionConflict as error:
        return respond({"error": str(error)}, 409)

    return respond({"pendingPlan": updated_pending, "warnings": warnings})
