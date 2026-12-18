from state import StateVersionConflict, read_state, write_state


MAX_ATTEMPTS = 3


def handler(event, context):
    plan_id = event.get("planId")
    if not isinstance(plan_id, str) or not plan_id:
        return {"status": "stale"}

    for attempt in range(MAX_ATTEMPTS):
        state = read_state()
        pending_plan = state.get("pendingPlan") if state else None
        if not isinstance(pending_plan, dict) or pending_plan.get("id") != plan_id:
            return {"status": "stale"}

        updated_state = dict(state)
        updated_state["currentPlan"] = pending_plan
        updated_state["pendingPlan"] = None
        try:
            write_state(updated_state, state["version"])
        except StateVersionConflict:
            if attempt == MAX_ATTEMPTS - 1:
                raise
            continue
        return {"status": "applied"}
