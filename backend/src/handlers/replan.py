from state import StateVersionConflict, read_state

from .delay_service import ApprovalExecutionError, replace_pending_plan
from .responses import respond


def handler(event, context):
    state = read_state()
    if state is None:
        return respond({"error": "State not found"}, 404)
    try:
        pending_plan = replace_pending_plan(state, force=True)
    except StateVersionConflict as error:
        return respond({"error": str(error)}, 409)
    except ApprovalExecutionError as error:
        return respond({"error": str(error)}, 502)
    return respond({"pendingPlan": pending_plan})
