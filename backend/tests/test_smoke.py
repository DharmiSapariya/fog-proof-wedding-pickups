import json
from pathlib import Path

import pytest
from handlers import (
    approve_plan,
    board,
    delays,
    demo_replay,
    demo_reset,
    driver,
    guest_train,
    start_trip,
    tickets,
)


SAMPLES = Path(__file__).parents[2] / "samples"


@pytest.mark.parametrize(
    ("endpoint", "request_sample", "response_sample"),
    [
        (delays, "delays.request.json", "delays.response.json"),
        (approve_plan, "approve-plan.request.json", "approve-plan.response.json"),
        (driver, "driver.request.json", "driver.response.json"),
        (start_trip, "start-trip.request.json", "start-trip.response.json"),
        (tickets, "tickets.request.json", "tickets.response.json"),
        (guest_train, "guest-train.request.json", "guest-train.response.json"),
        (demo_replay, "demo-replay.request.json", "demo-replay.response.json"),
    ],
)
def test_handler_returns_cors_enabled_sample(endpoint, request_sample, response_sample):
    request = json.loads((SAMPLES / request_sample).read_text())
    assert isinstance(request, dict)

    response = endpoint.handler({}, None)
    assert response["statusCode"] == 200
    assert response["headers"]["Access-Control-Allow-Origin"] == "*"
    assert response["headers"]["Content-Type"] == "application/json"
    payload = json.loads(response["body"])
    assert payload == json.loads((SAMPLES / response_sample).read_text())


def test_board_and_reset_read_and_write_seed_state(dynamodb_table):
    reset_response = demo_reset.handler({}, None)
    assert reset_response["statusCode"] == 200
    assert json.loads(reset_response["body"]) == {"status": "reset"}

    board_response = board.handler({}, None)
    assert board_response["statusCode"] == 200
    assert board_response["headers"]["Access-Control-Allow-Origin"] == "*"
    payload = json.loads(board_response["body"])
    assert payload["version"] == 1
    assert len(payload["guests"]) == 12
    assert len(payload["cars"]) == 3
    assert payload["currentPlan"]["cabGuestIds"] == []
    assert payload["pendingPlan"] is None
    assert payload["currentPlan"]["trips"] == [
        {
            "id": "T1",
            "carId": "C1",
            "guestIds": ["G01", "G02", "G03", "G04"],
            "pickupAt": "2026-12-20T05:00:00+05:30",
            "status": "planned",
        },
        {
            "id": "T2",
            "carId": "C2",
            "guestIds": ["G05", "G06", "G07"],
            "pickupAt": "2026-12-20T05:30:00+05:30",
            "status": "planned",
        },
        {
            "id": "T3",
            "carId": "C3",
            "guestIds": ["G08"],
            "pickupAt": "2026-12-20T05:30:00+05:30",
            "status": "planned",
        },
        {
            "id": "T4",
            "carId": "C1",
            "guestIds": ["G09", "G10", "G11", "G12"],
            "pickupAt": "2026-12-20T06:00:00+05:30",
            "status": "planned",
        },
    ]
