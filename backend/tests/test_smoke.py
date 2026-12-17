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
    ("endpoint", "sample"),
    [
        (board, "board.response.json"),
        (delays, "delays.response.json"),
        (approve_plan, "approve-plan.response.json"),
        (driver, "driver.response.json"),
        (start_trip, "start-trip.response.json"),
        (tickets, "tickets.response.json"),
        (guest_train, "guest-train.response.json"),
        (demo_replay, "demo-replay.response.json"),
        (demo_reset, "demo-reset.response.json"),
    ],
)
def test_handler_returns_cors_enabled_sample(endpoint, sample):
    response = endpoint.handler({}, None)
    assert response["statusCode"] == 200
    assert response["headers"]["Access-Control-Allow-Origin"] == "*"
    assert response["headers"]["Content-Type"] == "application/json"
    payload = json.loads(response["body"])
    assert payload == json.loads((SAMPLES / sample).read_text())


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
