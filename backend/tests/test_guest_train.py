import json
from pathlib import Path

import pytest

from handlers import board, demo_reset, guest_train
from state import StateVersionConflict, read_state


SAMPLES = Path(__file__).parents[2] / "samples"


def _request(payload, guest_id="G01"):
    return guest_train.handler(
        {"pathParameters": {"id": guest_id}, "body": json.dumps(payload)}, None
    )


def _payload(response):
    return json.loads(response["body"])


def _reset():
    demo_reset.handler({}, None)
    return read_state()


def test_saves_train_number_and_date_and_board_exposes_train_number(dynamodb_table):
    _reset()

    response = _request({"trainNumber": "12345", "date": "2026-12-21"})

    assert response["statusCode"] == 200
    assert _payload(response) == {
        "status": "saved",
        "guestId": "G01",
        "trainNumber": "12345",
    }
    state = read_state()
    guest = next(guest for guest in state["guests"] if guest["id"] == "G01")
    assert guest["trainNumber"] == "12345"
    assert guest["trainDate"] == "2026-12-21"
    assert guest["delayMinutes"] == 0
    assert guest["scheduledArrival"] == "2026-12-20T05:00:00+05:30"
    assert state["version"] == 2
    board_state = json.loads(board.handler({}, None)["body"])
    assert board_state["guests"][0]["trainNumber"] == "12345"


def test_accepts_demo_train_number(dynamodb_table):
    _reset()

    response = _request({"trainNumber": "DEMO123", "date": "2026-12-21"})

    assert response["statusCode"] == 200
    assert _payload(response)["trainNumber"] == "DEMO123"


def test_guest_train_samples_match_endpoint(dynamodb_table):
    _reset()
    request = json.loads((SAMPLES / "guest-train.request.json").read_text())

    response = guest_train.handler(request, None)

    assert response["statusCode"] == 200
    assert response["headers"]["Access-Control-Allow-Origin"] == "*"
    assert response["headers"]["Content-Type"] == "application/json"
    assert _payload(response) == json.loads(
        (SAMPLES / "guest-train.response.json").read_text()
    )


@pytest.mark.parametrize(
    ("payload", "message"),
    [
        (
            {"trainNumber": "1234", "date": "2026-12-21"},
            "trainNumber must be five digits or start with DEMO",
        ),
        (
            {"trainNumber": "12345", "date": "2026-2-21"},
            "date must be in YYYY-MM-DD format",
        ),
    ],
)
def test_rejects_invalid_guest_train_data(dynamodb_table, payload, message):
    _reset()

    response = _request(payload)

    assert response["statusCode"] == 400
    assert _payload(response) == {"error": message}


def test_unknown_guest_returns_not_found(dynamodb_table):
    _reset()

    response = _request(
        {"trainNumber": "12345", "date": "2026-12-21"}, guest_id="missing"
    )

    assert response["statusCode"] == 404
    assert _payload(response) == {"error": "Unknown guest"}


def test_stale_state_version_returns_conflict(dynamodb_table, monkeypatch):
    _reset()

    def stale_write(*args, **kwargs):
        raise StateVersionConflict("State version mismatch")

    monkeypatch.setattr(guest_train, "write_state", stale_write)
    response = _request({"trainNumber": "12345", "date": "2026-12-21"})

    assert response["statusCode"] == 409
    assert _payload(response) == {"error": "State version mismatch"}
