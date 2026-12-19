import json

import pytest

from handlers import delay_service, delays, demo_replay, demo_reset
from state import StateVersionConflict, read_state, write_state


def _request(handler, payload):
    return handler.handler({"body": json.dumps(payload)}, None)


def _payload(response):
    return json.loads(response["body"])


def _reset():
    demo_reset.handler({}, None)
    return read_state()


@pytest.fixture(autouse=True)
def mock_step_functions(monkeypatch):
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
    return calls


def test_delay_starts_approval_execution(dynamodb_table, mock_step_functions):
    _reset()

    response = _request(delays, {"guestId": "G01", "delayMinutes": 120})

    plan_id = _payload(response)["pendingPlan"]["id"]
    assert mock_step_functions == [
        {
            "stateMachineArn": (
                "arn:aws:states:us-east-1:123456789012:stateMachine:approval"
            ),
            "name": plan_id,
            "input": json.dumps({"planId": plan_id}),
        }
    ]


def test_typed_delay_saves_pending_plan_without_changing_current_plan(
    dynamodb_table,
):
    state = _reset()
    current_plan = state["currentPlan"]

    response = _request(delays, {"guestId": "G01", "delayMinutes": 120})

    assert response["statusCode"] == 200
    result = _payload(response)
    assert result["delayMinutes"] == 120
    assert result["pendingPlan"]["id"] == "P2"
    assert result["pendingPlan"]["cabGuestIds"] == []
    assert any(
        trip["guestIds"] == ["G01", "G02", "G03", "G04"]
        and trip["pickupAt"] == "2026-12-20T07:00:00+05:30"
        for trip in result["pendingPlan"]["trips"]
    )

    updated_state = read_state()
    assert updated_state["currentPlan"] == current_plan
    assert updated_state["pendingPlan"] == result["pendingPlan"]
    assert {
        guest["delayMinutes"]
        for guest in updated_state["guests"]
        if guest["trainNumber"] == "DEMOA"
    } == {120}


def test_repeating_typed_delay_does_not_add_minutes(dynamodb_table):
    _reset()
    request = {"guestId": "G01", "delayMinutes": 120}

    first = _payload(_request(delays, request))
    second = _payload(_request(delays, request))

    state = read_state()
    assert first["delayMinutes"] == second["delayMinutes"] == 120
    assert {
        guest["delayMinutes"]
        for guest in state["guests"]
        if guest["trainNumber"] == "DEMOA"
    } == {120}
    for key in ("trips", "cabGuestIds", "reasons"):
        assert first["pendingPlan"][key] == second["pendingPlan"][key]
    assert second["pendingPlan"]["id"] == "P3"


def test_demo_replay_applies_delay_to_train(dynamodb_table):
    _reset()

    response = _request(
        demo_replay, {"trainNumber": "DEMOA", "delayMinutes": 60}
    )

    assert response["statusCode"] == 200
    result = _payload(response)
    assert result["delayMinutes"] == 60
    assert result["pendingPlan"]["cabGuestIds"] == ["G11", "G12"]
    assert {
        guest["delayMinutes"]
        for guest in read_state()["guests"]
        if guest["trainNumber"] == "DEMOA"
    } == {60}


def test_unknown_guest_returns_404(dynamodb_table):
    _reset()

    response = _request(delays, {"guestId": "G99", "delayMinutes": 120})

    assert response["statusCode"] == 404
    assert "error" in _payload(response)


@pytest.mark.parametrize("delay_minutes", [-1, 1441, 1.5, "120", True])
def test_invalid_delay_minutes_returns_400(dynamodb_table, delay_minutes):
    _reset()

    response = _request(
        delays, {"guestId": "G01", "delayMinutes": delay_minutes}
    )

    assert response["statusCode"] == 400
    assert "error" in _payload(response)


def test_missing_delay_minutes_returns_400(dynamodb_table):
    _reset()

    response = _request(delays, {"guestId": "G01"})

    assert response["statusCode"] == 400
    assert "error" in _payload(response)


def test_message_delay_is_parsed_and_added_to_response_reasons(
    dynamodb_table, monkeypatch
):
    _reset()
    monkeypatch.setattr(
        delay_service,
        "read_delay",
        lambda message: {
            "delayMinutes": 180,
            "note": "Range reported; using the upper value of 3 ghante (180 minutes).",
        },
    )

    response = _request(
        delays,
        {"guestId": "G01", "message": "train 2-3 ghante late hai"},
    )

    result = _payload(response)
    assert response["statusCode"] == 200
    assert result["delayMinutes"] == 180
    assert "upper value" in result["note"]
    assert result["note"] in result["pendingPlan"]["reasons"]


def test_clarification_does_not_change_state(dynamodb_table, monkeypatch):
    state = _reset()
    monkeypatch.setattr(
        delay_service,
        "read_delay",
        lambda message: {
            "needsClarification": True,
            "question": "Kitne minute late?",
        },
    )

    response = _request(
        delays, {"guestId": "G01", "message": "late ho jayega"}
    )

    assert response["statusCode"] == 200
    assert _payload(response) == {
        "needsClarification": True,
        "question": "Kitne minute late?",
    }
    assert read_state() == state


def test_message_over_300_characters_returns_400(dynamodb_table):
    response = _request(
        delays,
        {"guestId": "G01", "message": "a" * 301},
    )

    assert response["statusCode"] == 400
    assert "error" in _payload(response)


def test_typed_delay_ignores_message(dynamodb_table, monkeypatch):
    _reset()
    monkeypatch.setattr(
        delay_service,
        "read_delay",
        lambda message: pytest.fail("message must be ignored"),
    )

    response = _request(
        delays,
        {
            "guestId": "G01",
            "delayMinutes": 120,
            "message": "a" * 301,
        },
    )

    assert response["statusCode"] == 200
    assert _payload(response)["delayMinutes"] == 120


def test_unknown_replay_train_returns_404(dynamodb_table):
    _reset()

    response = _request(
        demo_replay, {"trainNumber": "UNKNOWN", "delayMinutes": 60}
    )

    assert response["statusCode"] == 404
    assert "error" in _payload(response)


def test_version_conflict_returns_409(dynamodb_table, monkeypatch):
    _reset()

    def conflict(*args, **kwargs):
        raise StateVersionConflict("State version mismatch")

    monkeypatch.setattr(delay_service, "write_state", conflict)
    response = _request(delays, {"guestId": "G01", "delayMinutes": 120})

    assert response["statusCode"] == 409
    assert "error" in _payload(response)


def test_started_trip_is_preserved_when_replanning(dynamodb_table):
    state = _reset()
    started_trip = {
        "id": "T1",
        "carId": "C1",
        "guestIds": ["G01"],
        "pickupAt": "2026-12-20T05:00:00+05:30",
        "status": "started",
        "driverNote": "Keep this trip unchanged",
    }
    state["currentPlan"]["trips"][0] = started_trip
    state["version"] = write_state(state, state["version"])["version"]

    response = _request(delays, {"guestId": "G01", "delayMinutes": 120})

    assert response["statusCode"] == 200
    pending_plan = _payload(response)["pendingPlan"]
    assert pending_plan["trips"][0] == started_trip
    assert read_state()["currentPlan"]["trips"][0] == started_trip
