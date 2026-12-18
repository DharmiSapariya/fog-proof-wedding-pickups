import json
import time

import pytest
from handlers import apply_plan, approve_plan, save_token
from handlers.demo_reset import handler as reset_demo
from state import read_state, write_state


def _pending_state():
    reset_demo({}, None)
    state = read_state()
    state["pendingPlan"] = {
        "id": "P2",
        "trips": [{"id": "T2"}],
        "cabGuestIds": [],
        "reasons": [],
    }
    return write_state(state, state["version"])


class MockStepFunctionsClient:
    def __init__(self):
        self.successes = []

    def send_task_success(self, **kwargs):
        self.successes.append(kwargs)


@pytest.fixture
def mock_step_functions(monkeypatch):
    client = MockStepFunctionsClient()
    monkeypatch.setattr(
        approve_plan.boto3,
        "client",
        lambda service: client,
    )
    return client


def _approve(plan_id):
    return approve_plan.handler({"pathParameters": {"id": plan_id}}, None)


def _payload(response):
    return json.loads(response["body"])


def test_approve_with_wrong_id_returns_conflict(
    dynamodb_table, mock_step_functions
):
    _pending_state()

    response = _approve("P1")

    assert response["statusCode"] == 409
    assert "error" in _payload(response)
    assert mock_step_functions.successes == []


def test_approve_without_token_returns_conflict(
    dynamodb_table, mock_step_functions
):
    _pending_state()

    response = _approve("P2")

    assert response["statusCode"] == 409
    assert "retry" in _payload(response)["error"]
    assert mock_step_functions.successes == []


def test_approve_with_token_sends_task_success_without_changing_state(
    dynamodb_table, mock_step_functions
):
    state = _pending_state()
    save_token.handler({"planId": "P2", "taskToken": "token-2"}, None)

    response = _approve("P2")

    assert response["statusCode"] == 202
    assert _payload(response) == {"status": "applying"}
    assert mock_step_functions.successes == [
        {"taskToken": "token-2", "output": "{}"}
    ]
    assert read_state() == state
    assert dynamodb_table.get_item(Key={"pk": "TOKEN#P2"})["Item"][
        "taskToken"
    ] == "token-2"


def test_approve_applies_pending_plan_and_repeat_returns_conflict(
    dynamodb_table, monkeypatch
):
    class ApplyingStepFunctionsClient:
        def send_task_success(self, **kwargs):
            assert kwargs == {"taskToken": "token-2", "output": "{}"}
            apply_plan.handler({"planId": "P2"}, None)

    _pending_state()
    save_token.handler({"planId": "P2", "taskToken": "token-2"}, None)
    monkeypatch.setattr(
        approve_plan.boto3,
        "client",
        lambda service: ApplyingStepFunctionsClient(),
    )

    response = _approve("P2")

    updated = read_state()
    assert response["statusCode"] == 202
    assert updated["currentPlan"]["id"] == "P2"
    assert updated["pendingPlan"] is None

    repeated = _approve("P2")
    assert repeated["statusCode"] == 409


def test_save_token_sets_two_hour_ttl_and_does_not_change_state(dynamodb_table):
    state = _pending_state()
    now = int(time.time())

    assert save_token.handler(
        {"planId": "P2", "taskToken": "token-2"}, None
    ) == {"status": "ready"}

    token_item = dynamodb_table.get_item(Key={"pk": "TOKEN#P2"})["Item"]
    assert token_item["taskToken"] == "token-2"
    assert 7199 <= token_item["ttl"] - now <= 7200
    assert read_state() == state


def test_apply_plan_moves_matching_pending_plan_to_current(dynamodb_table):
    state = _pending_state()
    pending_plan = state["pendingPlan"]

    response = apply_plan.handler({"planId": "P2"}, None)

    updated = read_state()
    assert response == {"status": "applied"}
    assert updated["currentPlan"] == pending_plan
    assert updated["pendingPlan"] is None
    assert updated["version"] == state["version"] + 1


def test_apply_plan_with_stale_id_does_not_change_state(dynamodb_table):
    state = _pending_state()

    response = apply_plan.handler({"planId": "P1"}, None)

    assert response == {"status": "stale"}
    assert read_state() == state


def test_apply_plan_retries_version_conflict(dynamodb_table, monkeypatch):
    state = _pending_state()
    original_write = apply_plan.write_state
    attempts = 0

    def conflict_once(updated_state, expected_version):
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            raise apply_plan.StateVersionConflict("retry")
        return original_write(updated_state, expected_version)

    monkeypatch.setattr(apply_plan, "write_state", conflict_once)

    response = apply_plan.handler({"planId": "P2"}, None)

    assert response == {"status": "applied"}
    assert attempts == 2
    assert read_state()["pendingPlan"] is None
