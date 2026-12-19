import json

from handlers import (
    apply_plan,
    board,
    delay_service,
    delays,
    demo_reset,
    edit_plan,
    replan,
    start_trip,
)
from state import StateVersionConflict, read_state, write_state


def _payload(response):
    return json.loads(response["body"])


def _request(handler, payload, plan_id="P2"):
    return handler.handler(
        {
            "pathParameters": {"id": plan_id},
            "body": json.dumps(payload),
        },
        None,
    )


def _edit_body():
    return {
        "trips": [
            {
                "id": "T1",
                "carId": "C1",
                "guestIds": ["G01", "G02", "G03", "G04"],
                "pickupAt": "2026-12-20T05:00:00+05:30",
            },
            {
                "id": "T2",
                "carId": "C2",
                "guestIds": ["G05", "G06", "G07"],
                "pickupAt": "2026-12-20T05:30:00+05:30",
            },
            {
                "id": "T3",
                "carId": "C3",
                "guestIds": ["G08"],
                "pickupAt": "2026-12-20T05:30:00+05:30",
            },
            {
                "id": "T4",
                "carId": "C1",
                "guestIds": ["G09", "G10", "G11", "G12"],
                "pickupAt": "2026-12-20T06:00:00+05:30",
            },
        ],
        "cabGuestIds": [],
    }


def _state_with_pending(dynamodb_table, started=False):
    demo_reset.handler({}, None)
    state = read_state()
    if started:
        state["currentPlan"]["trips"][0]["status"] = "started"
    state["pendingPlan"] = {
        "id": "P2",
        "trips": [],
        "cabGuestIds": [],
        "reasons": [],
        "edited": False,
        "needsReplan": False,
    }
    return write_state(state, state["version"])


def _edit_error(body, state=None):
    if state is not None:
        write_state(state, state["version"])
    response = _request(edit_plan, body)
    assert response["statusCode"] == 400
    return _payload(response)["error"]


def test_edit_requires_matching_pending_plan(dynamodb_table):
    demo_reset.handler({}, None)
    no_pending = _request(edit_plan, _edit_body(), plan_id="P2")
    assert no_pending["statusCode"] == 409

    _state_with_pending(dynamodb_table)
    wrong_id = _request(edit_plan, _edit_body(), plan_id="P1")
    assert wrong_id["statusCode"] == 409


def test_edit_requires_every_guest_exactly_once(dynamodb_table):
    _state_with_pending(dynamodb_table)
    body = _edit_body()
    body["trips"][3]["guestIds"].remove("G12")
    assert "G12 is missing" in _edit_error(body)


def test_edit_rejects_guest_listed_twice(dynamodb_table):
    _state_with_pending(dynamodb_table)
    body = _edit_body()
    body["trips"][2]["guestIds"] = ["G08", "G08"]
    assert "G08 is listed more than once" in _edit_error(body)


def test_edit_rejects_guest_in_trip_and_cab(dynamodb_table):
    _state_with_pending(dynamodb_table)
    body = _edit_body()
    body["cabGuestIds"] = ["G01"]
    assert "G01 is listed more than once" in _edit_error(body)


def test_edit_rejects_trip_over_car_capacity(dynamodb_table):
    _state_with_pending(dynamodb_table)
    body = _edit_body()
    body["trips"][1]["guestIds"].append("G08")
    body["trips"][2]["guestIds"].clear()
    assert "exceeds car C2's seats" in _edit_error(body)


def test_edit_rejects_unknown_car(dynamodb_table):
    _state_with_pending(dynamodb_table)
    body = _edit_body()
    body["trips"][0]["carId"] = "C99"
    assert "Unknown car C99" in _edit_error(body)


def test_edit_rejects_unknown_guest(dynamodb_table):
    _state_with_pending(dynamodb_table)
    body = _edit_body()
    body["trips"][3]["guestIds"][-1] = "G99"
    assert "Unknown guest G99" in _edit_error(body)


def test_edit_rejects_removing_started_trip(dynamodb_table):
    _state_with_pending(dynamodb_table, started=True)
    body = _edit_body()
    body["trips"].pop(0)
    assert "Started trip T1 cannot be removed" in _edit_error(body)


def test_edit_rejects_moving_started_trip(dynamodb_table):
    _state_with_pending(dynamodb_table, started=True)
    body = _edit_body()
    body["trips"][0]["pickupAt"] = "2026-12-20T05:01:00+05:30"
    assert "Started trip T1 cannot be changed or moved" in _edit_error(body)


def test_edit_rejects_pickup_before_latest_guest_ready_time(dynamodb_table):
    _state_with_pending(dynamodb_table)
    state = read_state()
    state["guests"][0]["scheduledArrival"] = "2026-12-20T05:10:00+05:30"
    body = _edit_body()
    body["trips"][0]["pickupAt"] = "2026-12-20T05:05:00+05:30"
    assert "earlier than a guest's ready time" in _edit_error(body, state)


def test_edit_rejects_first_car_trip_before_free_time_plus_travel(dynamodb_table):
    _state_with_pending(dynamodb_table)
    state = read_state()
    for guest in state["guests"][:4]:
        guest["scheduledArrival"] = "2026-12-20T04:00:00+05:30"
    body = _edit_body()
    body["trips"][0]["pickupAt"] = "2026-12-20T04:59:00+05:30"
    assert "first trip" in _edit_error(body, state)


def test_edit_rejects_car_trips_less_than_sixty_minutes_apart(dynamodb_table):
    _state_with_pending(dynamodb_table)
    state = read_state()
    for guest in state["guests"][8:]:
        guest["scheduledArrival"] = "2026-12-20T05:00:00+05:30"
    body = _edit_body()
    body["trips"][3]["pickupAt"] = "2026-12-20T05:59:00+05:30"
    assert "at least 60 minutes apart" in _edit_error(body, state)


def test_edit_rejects_pickup_time_without_valid_0530_offset(dynamodb_table):
    _state_with_pending(dynamodb_table)
    body = _edit_body()
    body["trips"][0]["pickupAt"] = "2026-12-20T05:00:00Z"
    assert "valid ISO time with +05:30" in _edit_error(body)


def test_valid_edit_keeps_id_and_apply_uses_stored_edited_plan(dynamodb_table):
    _state_with_pending(dynamodb_table)
    body = _edit_body()
    body["trips"][0]["pickupAt"] = "2026-12-20T05:05:00+05:30"
    body["trips"][3]["pickupAt"] = "2026-12-20T06:05:00+05:30"

    response = _request(edit_plan, body)

    result = _payload(response)
    assert response["statusCode"] == 200
    assert result["pendingPlan"]["id"] == "P2"
    assert result["pendingPlan"]["edited"] is True
    assert result["pendingPlan"]["reasons"] == ["Edited by coordinator"]
    assert result["warnings"] == []
    apply_plan.handler({"planId": "P2"}, None)
    assert read_state()["currentPlan"] == result["pendingPlan"]


def test_edit_returns_warning_for_guest_waiting_over_twenty_minutes(
    dynamodb_table,
):
    _state_with_pending(dynamodb_table)
    body = _edit_body()
    body["trips"][0]["pickupAt"] = "2026-12-20T05:21:00+05:30"
    body["trips"][3]["pickupAt"] = "2026-12-20T06:21:00+05:30"

    response = _request(edit_plan, body)

    assert response["statusCode"] == 200
    assert any(
        "G01" in warning and "21 minutes" in warning
        for warning in _payload(response)["warnings"]
    )


def test_edit_returns_conflict_on_versioned_write_conflict(dynamodb_table, monkeypatch):
    _state_with_pending(dynamodb_table)
    monkeypatch.setattr(
        edit_plan,
        "write_state",
        lambda *args, **kwargs: (_ for _ in ()).throw(
            StateVersionConflict("conflict")
        ),
    )

    response = _request(edit_plan, _edit_body())

    assert response["statusCode"] == 409


def test_edited_pending_plan_is_not_overwritten_by_delay(dynamodb_table):
    _state_with_pending(dynamodb_table)
    state = read_state()
    edited = dict(state["pendingPlan"])
    edited.update({"edited": True, "trips": _edit_body()["trips"]})
    state["pendingPlan"] = edited
    write_state(state, state["version"])

    response = _request(delays, {"guestId": "G01", "delayMinutes": 60})

    updated = read_state()
    assert response["statusCode"] == 200
    assert _payload(response)["pendingPlan"]["id"] == "P2"
    assert updated["pendingPlan"]["trips"] == edited["trips"]
    assert updated["pendingPlan"]["needsReplan"] is True
    assert {guest["delayMinutes"] for guest in updated["guests"][:4]} == {60}


def test_edited_pending_plan_is_not_overwritten_when_trip_starts(dynamodb_table):
    _state_with_pending(dynamodb_table)
    state = read_state()
    edited = dict(state["pendingPlan"])
    edited.update({"edited": True, "trips": _edit_body()["trips"]})
    state["pendingPlan"] = edited
    write_state(state, state["version"])

    response = start_trip.handler({"pathParameters": {"id": "T1"}}, None)

    updated = read_state()
    assert response["statusCode"] == 200
    assert updated["currentPlan"]["trips"][0]["status"] == "started"
    assert updated["pendingPlan"]["id"] == "P2"
    assert updated["pendingPlan"]["trips"] == edited["trips"]
    assert updated["pendingPlan"]["needsReplan"] is True


def test_replan_discards_edit_creates_new_plan_and_execution(
    dynamodb_table, monkeypatch
):
    _state_with_pending(dynamodb_table)
    state = read_state()
    state["pendingPlan"].update({"edited": True, "needsReplan": True})
    write_state(state, state["version"])
    calls = []

    class StepFunctionsClient:
        def start_execution(self, **kwargs):
            calls.append(kwargs)

    monkeypatch.setenv(
        "STATE_MACHINE_ARN",
        "arn:aws:states:us-east-1:123456789012:stateMachine:approval",
    )
    monkeypatch.setattr(
        delay_service.boto3,
        "client",
        lambda service: StepFunctionsClient(),
    )

    response = replan.handler({}, None)

    pending = _payload(response)["pendingPlan"]
    assert response["statusCode"] == 200
    assert pending["id"] != "P2"
    assert pending["edited"] is False
    assert pending["needsReplan"] is False
    assert "Edited by coordinator" not in pending["reasons"]
    assert calls[0]["name"] == pending["id"]
    assert read_state()["pendingPlan"] == pending


def test_replan_restores_previous_pending_plan_if_execution_fails(
    dynamodb_table, monkeypatch
):
    state = _state_with_pending(dynamodb_table)
    state["pendingPlan"].update({"edited": True, "needsReplan": True})
    state = write_state(state, state["version"])

    class StepFunctionsClient:
        def start_execution(self, **kwargs):
            raise RuntimeError("unavailable")

    monkeypatch.setenv(
        "STATE_MACHINE_ARN",
        "arn:aws:states:us-east-1:123456789012:stateMachine:approval",
    )
    monkeypatch.setattr(
        delay_service.boto3,
        "client",
        lambda service: StepFunctionsClient(),
    )

    response = replan.handler({}, None)

    assert response["statusCode"] == 502
    assert read_state()["pendingPlan"] == state["pendingPlan"]


def test_board_includes_edit_flags_for_pending_plan(dynamodb_table):
    _state_with_pending(dynamodb_table)
    state = read_state()
    state["pendingPlan"] = {"id": "P2"}
    write_state(state, state["version"])

    payload = _payload(board.handler({}, None))

    assert payload["pendingPlan"]["edited"] is False
    assert payload["pendingPlan"]["needsReplan"] is False
