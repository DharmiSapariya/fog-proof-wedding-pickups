import pytest

from ai import delay_reader


@pytest.mark.parametrize(
    ("message", "minutes"),
    [
        ("train 2 ghante late hai", 120),
        ("aadha ghanta late", 30),
        ("1 ghanta 20 minute", 80),
        ("one hour and two minutes late", 62),
        ("dedh ghanta late", 90),
        ("dhai ghante late", 150),
        ("sawa ghanta late", 75),
        ("pona ghanta late", 45),
        ("३ घंटे देर", 180),
        ("दो घंटे late", 120),
        ("1.5 hours late", 90),
    ],
)
def test_rules_parse_delay_without_model(monkeypatch, message, minutes):
    monkeypatch.setattr(
        delay_reader,
        "_invoke_model",
        lambda value: pytest.fail("rules should handle this message"),
    )

    result = delay_reader.read_delay(message)

    assert result["delayMinutes"] == minutes
    assert isinstance(result["note"], str)


def test_range_uses_upper_value_and_explains_it(monkeypatch):
    monkeypatch.setattr(
        delay_reader,
        "_invoke_model",
        lambda value: pytest.fail("rules should handle this message"),
    )

    result = delay_reader.read_delay("train 2-3 ghante late hai")

    assert result["delayMinutes"] == 180
    assert "upper value" in result["note"]
    assert "3 ghante" in result["note"]


def test_unclear_message_uses_model_fallback(monkeypatch):
    monkeypatch.setattr(delay_reader, "_invoke_model", lambda message: None)

    assert delay_reader.read_delay("late ho jayega") == {
        "needsClarification": True,
        "question": "Kitne minute late?",
    }


@pytest.mark.parametrize("model_result", [None, 5000, True, 30.5])
def test_invalid_model_output_needs_clarification(monkeypatch, model_result):
    monkeypatch.setattr(
        delay_reader, "_invoke_model", lambda message: model_result
    )

    assert delay_reader.read_delay("train late")["needsClarification"] is True


def test_model_failure_needs_clarification(monkeypatch):
    def fail(message):
        raise TimeoutError

    monkeypatch.setattr(delay_reader, "_invoke_model", fail)

    assert delay_reader.read_delay("train late")["needsClarification"] is True


def test_none_provider_does_not_read_key_or_call_model(monkeypatch):
    monkeypatch.setenv("MODEL_PROVIDER", "none")
    monkeypatch.setattr(
        delay_reader,
        "_get_api_key",
        lambda: pytest.fail("none provider must not read an API key"),
    )

    assert delay_reader.read_delay("late ho jayega")["needsClarification"]
