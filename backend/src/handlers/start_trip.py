from state import StateVersionConflict, read_state, write_state

from .delay_service import ApprovalExecutionError, replace_pending_plan
from .responses import respond


def handler(event, context):
    state = read_state()
    if state is None:
        return respond({"error": "State not found"}, 404)

    trip_id = (event.get("pathParameters") or {}).get("id")
    current_plan = state["currentPlan"]
    trips = [dict(trip) for trip in current_plan["trips"]]
    trip = next((item for item in trips if item["id"] == trip_id), None)
    if trip is None:
        return respond({"error": "Unknown trip"}, 404)
    if trip.get("status") == "started":
        return respond({"status": "started"})

    trip["status"] = "started"
    updated_state = dict(state)
    updated_plan = dict(current_plan)
    updated_plan["trips"] = trips
    updated_state["currentPlan"] = updated_plan

    try:
        if state.get("pendingPlan") is not None:
            replace_pending_plan(updated_state)
        else:
            write_state(updated_state, state["version"])
    except StateVersionConflict as error:
        return respond({"error": str(error)}, 409)
    except ApprovalExecutionError as error:
        return respond({"error": str(error)}, 502)

    return respond({"status": "started"})
