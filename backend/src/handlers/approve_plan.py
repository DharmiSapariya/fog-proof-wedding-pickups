import os

import boto3

from state import read_state

from .responses import respond


def handler(event, context):
    plan_id = (event.get("pathParameters") or {}).get("id")
    state = read_state()
    pending_plan = state.get("pendingPlan") if state else None
    if not isinstance(pending_plan, dict) or pending_plan.get("id") != plan_id:
        return respond({"error": "Plan is no longer pending"}, 409)

    table = boto3.resource("dynamodb").Table(os.environ["DYNAMODB_TABLE"])
    token_item = table.get_item(Key={"pk": f"TOKEN#{plan_id}"}).get("Item")
    task_token = token_item.get("taskToken") if token_item else None
    if not task_token:
        return respond({"error": "Approval is not ready, retry"}, 409)

    boto3.client("stepfunctions").send_task_success(
        taskToken=task_token,
        output="{}",
    )
    return respond({"status": "applying"}, 202)
