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
        (board, "board.request.json", "board.response.json"),
        (delays, "delays.request.json", "delays.response.json"),
        (approve_plan, "approve-plan.request.json", "approve-plan.response.json"),
        (driver, "driver.request.json", "driver.response.json"),
        (start_trip, "start-trip.request.json", "start-trip.response.json"),
        (tickets, "tickets.request.json", "tickets.response.json"),
        (guest_train, "guest-train.request.json", "guest-train.response.json"),
        (demo_replay, "demo-replay.request.json", "demo-replay.response.json"),
        (demo_reset, "demo-reset.request.json", "demo-reset.response.json"),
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


def test_board_sample_contains_required_demo_data():
    payload = json.loads(board.handler({}, None)["body"])
    assert len(payload["guests"]) == 12
    assert {guest["id"] for guest in payload["guests"] if guest["elder"]} == {
        "G01",
        "G06",
        "G10",
    }
    assert [car["seats"] for car in payload["cars"]] == [4, 3, 3]
    assert payload["currentPlan"] is not None
    assert payload["pendingPlan"]["status"] == "pending"
    planned_guests = {
        guest_id
        for assignment in payload["pendingPlan"]["assignments"]
        for guest_id in assignment["guestIds"]
    }
    assert planned_guests == {guest["id"] for guest in payload["guests"]}
    assert {
        assignment["carId"] for assignment in payload["pendingPlan"]["assignments"]
    } <= {car["id"] for car in payload["cars"]}
