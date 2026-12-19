from state import read_state

from .responses import respond


def handler(event, context):
    state = read_state()
    if state is None:
        return respond({"error": "STATE item not found; POST /demo/reset first"}, 404)
    response_state = {key: value for key, value in state.items() if key != "pk"}
    pending_plan = response_state.get("pendingPlan")
    if isinstance(pending_plan, dict):
        response_state["pendingPlan"] = {
            **pending_plan,
            "edited": pending_plan.get("edited", False),
            "needsReplan": pending_plan.get("needsReplan", False),
        }
    return respond(response_state)
