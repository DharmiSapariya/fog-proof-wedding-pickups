import io
import json
import urllib.error

import pytest

from handlers import board, delay_service, demo_reset, live_train_checks
from state import read_state, write_state


def _reset():
    demo_reset.handler({}, None)
    return read_state()


def _set_real_trains(state, trains):
    guests = [dict(guest) for guest in state["guests"]]
    for guest in guests:
        guest["trainNumber"] = trains.get(guest["id"], "DEMOA")
    write_state({**state, "guests": guests}, state["version"])
    return read_state()


def _payload(delay=20, station="NDLS", **data_fields):
    route = [
        {
            "stationCode": station,
            "isHalt": True,
            "status": "upcoming",
            "scheduledArrival": "2026-12-20T08:00:00+05:30",
            "actualArrival": "2026-12-20T08:20:00+05:30",
            "delayArrival": delay,
            "provenance": "predicted",
        }
    ]
    return {
        "success": True,
        "data": {
            "trainNumber": "12723",
            "status": "running",
            "isLive": True,
            "delayMinutes": -7,
            "route": route,
            **data_fields,
        },
        "meta": {},
    }


def _run(monkeypatch, response=None, error=None, replan_error=False):
    requests = []

    def fake_urlopen(request, timeout):
        requests.append((request, timeout))
        if error:
            raise error
        return io.BytesIO(json.dumps(response).encode())

    monkeypatch.setattr(live_train_checks, "_urlopen", fake_urlopen)
    ssm_calls = []

    class SsmClient:
        def get_parameter(self, **kwargs):
            ssm_calls.append(kwargs)
            return {"Parameter": {"Value": "mock-key"}}

    monkeypatch.setattr(
        live_train_checks.boto3,
        "client",
        lambda service: SsmClient() if service == "ssm" else None,
    )
    executions = []

    def start_execution(plan_id):
        if replan_error:
            raise RuntimeError("step functions unavailable")
        executions.append(plan_id)

    monkeypatch.setattr(
        delay_service,
        "_start_execution",
        start_execution,
    )
    monkeypatch.setattr(live_train_checks, "_railradar_key", None)
    monkeypatch.setenv("DESTINATION_STATION", "NDLS")
    monkeypatch.setenv("STATE_MACHINE_ARN", "arn:aws:states:region:account:stateMachine:test")
    live_train_checks.handler({}, None)
    return requests, ssm_calls, executions


def _meaningful_state(state):
    return {
        "guests": state["guests"],
        "currentPlan": state["currentPlan"],
        "pendingPlan": state.get("pendingPlan"),
    }


def test_delay_over_threshold_updates_train_and_replans_once(
    dynamodb_table, monkeypatch
):
    state = _reset()
    _set_real_trains(state, {"G01": "12723", "G02": "12723"})

    requests, ssm_calls, executions = _run(monkeypatch, _payload())

    updated = read_state()
    assert len(requests) == 1
    assert requests[0][0].full_url == (
        "https://api.railradar.in/v1/trains/12723/live?haltsOnly=true"
    )
    assert requests[0][0].get_header("Authorization") == "Bearer " + "mock-key"
    assert requests[0][1] == 5
    assert ssm_calls == [
        {"Name": "/lene/railradar-key", "WithDecryption": True}
    ]
    assert executions == [updated["pendingPlan"]["id"]]
    assert {
        guest["delayMinutes"]
        for guest in updated["guests"]
        if guest["trainNumber"] == "12723"
    } == {20}
    assert updated["pendingPlan"]["needsReplan"] is False


def test_delay_within_threshold_does_not_change_state(dynamodb_table, monkeypatch):
    state = _reset()
    _set_real_trains(state, {"G01": "12723"})
    before = read_state()

    requests, _, executions = _run(monkeypatch, _payload(delay=10))

    assert len(requests) == 1
    assert executions == []
    assert read_state() == before


@pytest.mark.parametrize(
    ("arrival_delay", "saved_delay", "expected_delay"),
    [(-7, 30, 0), (2000, 0, 1440)],
)
def test_destination_delay_is_clamped(
    dynamodb_table, monkeypatch, arrival_delay, saved_delay, expected_delay
):
    state = _reset()
    guests = [dict(guest) for guest in state["guests"]]
    guests[0]["trainNumber"] = "12723"
    guests[0]["delayMinutes"] = saved_delay
    write_state({**state, "guests": guests}, state["version"])

    _run(monkeypatch, _payload(delay=arrival_delay))

    assert read_state()["guests"][0]["delayMinutes"] == expected_delay


@pytest.mark.parametrize(
    ("response", "error"),
    [
        (_payload(station="BPL"), None),
        (_payload(delay=None), None),
        (_payload(isLive=False), None),
        (None, urllib.error.HTTPError("url", 422, "not running", {}, None)),
        (None, urllib.error.HTTPError("url", 429, "rate limited", {}, None)),
        (None, TimeoutError("timed out")),
    ],
)
def test_failures_preserve_train_and_plan_and_add_warning(
    dynamodb_table, monkeypatch, response, error
):
    state = _reset()
    _set_real_trains(state, {"G01": "12723"})
    before = read_state()

    _run(monkeypatch, response, error)

    after = read_state()
    assert _meaningful_state(after) == _meaningful_state(before)
    assert len(after["warnings"]) == 1
    assert "12723" in after["warnings"][0]


def test_demo_trains_are_skipped(dynamodb_table, monkeypatch):
    _reset()
    requests, ssm_calls, executions = _run(monkeypatch, _payload())

    assert requests == []
    assert ssm_calls == []
    assert executions == []


def test_ssm_key_is_cached_across_distinct_train_requests(
    dynamodb_table, monkeypatch
):
    state = _reset()
    _set_real_trains(state, {"G01": "12723", "G05": "12951"})

    requests, ssm_calls, _ = _run(monkeypatch, _payload())

    assert len(requests) == 2
    assert len(ssm_calls) == 1


def test_edited_pending_plan_is_preserved_and_flagged_for_replan(
    dynamodb_table, monkeypatch
):
    state = _reset()
    state = _set_real_trains(state, {"G01": "12723"})
    edited_plan = {
        "id": "P2",
        "trips": [{"id": "edited-trip"}],
        "cabGuestIds": [],
        "reasons": [],
        "edited": True,
        "needsReplan": False,
    }
    write_state(
        {**state, "pendingPlan": edited_plan},
        state["version"],
    )

    _, _, executions = _run(monkeypatch, _payload())

    updated = read_state()
    assert updated["pendingPlan"] == {**edited_plan, "needsReplan": True}
    assert updated["guests"][0]["delayMinutes"] == 20
    assert executions == []


def test_replan_failure_restores_guest_delay_and_adds_warning(
    dynamodb_table, monkeypatch
):
    state = _reset()
    _set_real_trains(state, {"G01": "12723"})
    before = read_state()

    _run(monkeypatch, _payload(), replan_error=True)

    after = read_state()
    assert _meaningful_state(after) == _meaningful_state(before)
    assert after["warnings"] == ["Train 12723: replan failed."]


def test_warnings_keep_only_five_newest(dynamodb_table):
    state = _reset()
    for index in range(6):
        state = live_train_checks._record_warning(state, f"warning {index}")

    assert state["warnings"] == [
        "warning 1",
        "warning 2",
        "warning 3",
        "warning 4",
        "warning 5",
    ]


def test_board_includes_live_train_warnings(dynamodb_table):
    state = _reset()
    live_train_checks._record_warning(state, "Train 12723: check failed.")

    response = board.handler({}, None)

    assert json.loads(response["body"])["warnings"] == [
        "Train 12723: check failed."
    ]
