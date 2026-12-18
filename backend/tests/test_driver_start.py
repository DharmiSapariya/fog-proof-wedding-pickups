import json

import pytest
from handlers import (
    apply_plan,
    approve_plan,
    delay_service,
    delays,
    demo_reset,
    driver,
    start_trip,
)
from state import StateVersionConflict, read_state, write_state


def _payload(response):
    return json.loads(response["body"])


def _reset():
    demo_reset.handler({}, None)
    return read_state()


@pytest.fixture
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


def test_driver_returns_only_sorted_car_trips_with_guest_names(dynamodb_table):
    state = _reset()
    state["currentPlan"]["trips"].reverse()
    write_state(state, state["version"])

    response = driver.handler({"pathParameters": {"id": "C1"}}, None)

    assert response["statusCode"] == 200
    assert _payload(response) == {
        "driverName": "Ravi Kumar",
        "trips": [
            {
                "id": "T1",
                "pickupAt": "2026-12-20T05:00:00+05:30",
                "guests": ["Aarav Mehta", "Isha Kapoor", "Kabir Shah", "Mira Joshi"],
                "status": "planned",
                "message": "",
            },
            {
                "id": "T4",
                "pickupAt": "2026-12-20T06:00:00+05:30",
                "guests": ["Rohan Iyer", "Leela Menon", "Arjun Bose", "Sana Khanna"],
                "status": "planned",
                "message": "",
            },
        ],
    }


def test_driver_unknown_car_returns_404(dynamodb_table):
    _reset()

    response = driver.handler({"pathParameters": {"id": "C4"}}, None)

    assert response["statusCode"] == 404


def test_start_unknown_trip_returns_404(dynamodb_table):
    _reset()

    response = start_trip.handler({"pathParameters": {"id": "T99"}}, None)

    assert response["statusCode"] == 404


def test_start_trip_is_idempotent(dynamodb_table, mock_step_functions):
    state = _reset()
    event = {"pathParameters": {"id": "T1"}}

    first = start_trip.handler(event, None)
    started_state = read_state()
    second = start_trip.handler(event, None)

    assert first["statusCode"] == second["statusCode"] == 200
    assert _payload(first) == _payload(second) == {"status": "started"}
    assert started_state["currentPlan"]["trips"][0]["status"] == "started"
    assert started_state["version"] == state["version"] + 1
    assert read_state() == started_state
    assert mock_step_functions == []


def test_start_trip_returns_conflict_on_versioned_write_conflict(
    dynamodb_table, monkeypatch
):
    _reset()

    def conflict(*args, **kwargs):
        raise StateVersionConflict("State version mismatch")

    monkeypatch.setattr(start_trip, "write_state", conflict)
    response = start_trip.handler({"pathParameters": {"id": "T1"}}, None)

    assert response["statusCode"] == 409


def test_start_replaces_pending_plan_and_stales_old_approval(
    dynamodb_table, mock_step_functions
):
    _reset()
    delay_response = delays.handler(
        {"body": json.dumps({"guestId": "G01", "delayMinutes": 60})},
        None,
    )
    old_plan = _payload(delay_response)["pendingPlan"]

    response = start_trip.handler({"pathParameters": {"id": "T1"}}, None)

    state = read_state()
    pending_plan = state["pendingPlan"]
    started_trip = state["currentPlan"]["trips"][0]
    assert response["statusCode"] == 200
    assert pending_plan["id"] != old_plan["id"]
    assert pending_plan["id"] == "P3"
    assert next(trip for trip in pending_plan["trips"] if trip["id"] == "T1") == started_trip
    assert [call["name"] for call in mock_step_functions] == [
        old_plan["id"],
        pending_plan["id"],
    ]
    assert approve_plan.handler(
        {"pathParameters": {"id": old_plan["id"]}}, None
    )["statusCode"] == 409


def test_later_delay_preserves_started_trip_when_new_plan_is_applied(
    dynamodb_table, mock_step_functions
):
    _reset()
    start_trip.handler({"pathParameters": {"id": "T1"}}, None)
    started_trip = next(
        trip for trip in read_state()["currentPlan"]["trips"] if trip["id"] == "T1"
    )

    response = delays.handler(
        {"body": json.dumps({"guestId": "G05", "delayMinutes": 45})},
        None,
    )
    pending_plan = _payload(response)["pendingPlan"]
    assert next(trip for trip in pending_plan["trips"] if trip["id"] == "T1") == started_trip

    apply_plan.handler({"planId": pending_plan["id"]}, None)

    current_trip = next(
        trip for trip in read_state()["currentPlan"]["trips"] if trip["id"] == "T1"
    )
    assert current_trip == started_trip
