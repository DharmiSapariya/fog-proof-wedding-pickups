import json
import math
import os
from pathlib import Path

import boto3

from planner import plan
from state import StateVersionConflict, read_state, write_state

from ai.delay_reader import MAX_MESSAGE_LENGTH, read_delay
from .responses import respond


class ApprovalExecutionError(Exception):
    pass


def _start_execution(plan_id):
    boto3.client("stepfunctions").start_execution(
        stateMachineArn=os.environ["STATE_MACHINE_ARN"],
        name=plan_id,
        input=json.dumps({"planId": plan_id}),
    )


SEED_CARS = json.loads(
    Path(__file__).parents[1].joinpath("seed.json").read_text()
)["cars"]


def _request_body(event):
    try:
        body = event.get("body", {})
        if isinstance(body, str):
            body = json.loads(body)
    except (TypeError, ValueError):
        return None
    return body if isinstance(body, dict) else None


def _delay_minutes(body):
    value = body.get("delayMinutes")
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    if isinstance(value, float) and (
        not math.isfinite(value) or not value.is_integer()
    ):
        return None
    minutes = int(value)
    return minutes if 0 <= minutes <= 1440 else None


def replace_pending_plan(
    current_state, guests=None, force=False, extra_reasons=None
):
    guest_source = current_state["guests"] if guests is None else guests
    guests = [dict(guest) for guest in guest_source]
    for guest in guests:
        guest["delayMinutes"] = int(guest.get("delayMinutes", 0))

    updated_state = dict(current_state)
    updated_state["guests"] = guests
    existing_pending = current_state.get("pendingPlan")
    if existing_pending and existing_pending.get("edited") and not force:
        pending_plan = dict(existing_pending)
        pending_plan["needsReplan"] = True
        if extra_reasons:
            pending_plan["reasons"] = [
                *pending_plan.get("reasons", []),
                *extra_reasons,
            ]
        updated_state["pendingPlan"] = pending_plan
        write_state(updated_state, current_state["version"])
        return pending_plan

    current_plan = current_state["currentPlan"]
    started_trips = [
        trip for trip in current_plan["trips"] if trip.get("status") == "started"
    ]
    planned = plan(guests, SEED_CARS, started_trips)
    if extra_reasons:
        planned["reasons"].extend(extra_reasons)
    next_version = int(current_state["version"]) + 1
    pending_plan = {
        "id": f"P{next_version}",
        **planned,
        "edited": False,
        "needsReplan": False,
    }
    updated_state["pendingPlan"] = pending_plan

    saved_state = write_state(updated_state, current_state["version"])
    try:
        _start_execution(pending_plan["id"])
    except Exception as error:
        rollback_state = dict(saved_state)
        rollback_state["guests"] = current_state["guests"]
        rollback_state["pendingPlan"] = current_state.get("pendingPlan")
        try:
            write_state(rollback_state, saved_state["version"])
        except StateVersionConflict as conflict:
            raise ApprovalExecutionError(
                "Could not start approval execution; state changed concurrently"
            ) from conflict
        raise ApprovalExecutionError(
            "Could not start approval execution; previous pending plan restored"
        ) from error
    return pending_plan


def apply_delay(event, by_guest):
    body = _request_body(event)
    if body is None:
        return respond({"error": "Request body must be a JSON object"}, 400)

    delay_note = None
    if "delayMinutes" not in body and "message" in body:
        message = body["message"]
        if not isinstance(message, str):
            return respond({"error": "message must be a string"}, 400)
        if len(message) > MAX_MESSAGE_LENGTH:
            return respond(
                {"error": "message must be 300 characters or fewer"},
                400,
            )
        delay_report = read_delay(message)
        if delay_report.get("needsClarification"):
            return respond(delay_report)
        delay_minutes = delay_report["delayMinutes"]
        delay_note = delay_report["note"]
    else:
        delay_minutes = _delay_minutes(body)

    if delay_minutes is None:
        return respond(
            {"error": "delayMinutes must be a whole number between 0 and 1440"},
            400,
        )

    current_state = read_state()
    if current_state is None:
        return respond({"error": "State not found"}, 404)

    if by_guest:
        guest_id = body.get("guestId")
        if not isinstance(guest_id, str) or not guest_id:
            return respond({"error": "guestId is required"}, 400)
        guest = next(
            (item for item in current_state["guests"] if item["id"] == guest_id),
            None,
        )
        if guest is None:
            return respond({"error": "Unknown guest"}, 404)
        train_number = guest["trainNumber"]
    else:
        train_number = body.get("trainNumber")
        if not isinstance(train_number, str) or not train_number:
            return respond({"error": "trainNumber is required"}, 400)

    guests = [dict(guest) for guest in current_state["guests"]]
    for guest in guests:
        guest["delayMinutes"] = int(guest.get("delayMinutes", 0))
    matching_guests = [
        guest for guest in guests if guest["trainNumber"] == train_number
    ]
    if not matching_guests:
        entity = "guest's train" if by_guest else "train"
        return respond({"error": f"Unknown {entity}"}, 404)
    for guest in matching_guests:
        guest["delayMinutes"] = delay_minutes

    try:
        pending_plan = replace_pending_plan(
            current_state,
            guests,
            extra_reasons=[delay_note] if delay_note else None,
        )
    except StateVersionConflict as error:
        return respond({"error": str(error)}, 409)
    except ApprovalExecutionError as error:
        return respond({"error": str(error)}, 502)

    result = {"delayMinutes": delay_minutes, "pendingPlan": pending_plan}
    if delay_note:
        result["note"] = delay_note
    return respond(result)
