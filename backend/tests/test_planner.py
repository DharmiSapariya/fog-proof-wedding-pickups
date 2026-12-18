import json
from collections import Counter
from datetime import datetime, timedelta
from pathlib import Path

from planner import plan


SEED = json.loads((Path(__file__).parents[1] / "src" / "seed.json").read_text())


def _assert_valid_plan(result, guests, cars):
    seat_limits = {car["id"]: car["seats"] for car in cars}
    guest_counts = Counter(result["cabGuestIds"])

    for trip in result["trips"]:
        assert len(trip["guestIds"]) <= seat_limits[trip["carId"]]
        guest_counts.update(trip["guestIds"])

    assert guest_counts == Counter(guest["id"] for guest in guests)


def _guests_with_delay(train_number, delay_minutes):
    guests = [dict(guest) for guest in SEED["guests"]]
    for guest in guests:
        if guest["trainNumber"] == train_number:
            guest["delayMinutes"] = delay_minutes
    return guests


def test_on_time_plan_matches_seed():
    result = plan(SEED["guests"], SEED["cars"], [])

    assert result == {
        "trips": SEED["currentPlan"]["trips"],
        "cabGuestIds": SEED["currentPlan"]["cabGuestIds"],
        "reasons": SEED["currentPlan"]["reasons"],
    }
    _assert_valid_plan(result, SEED["guests"], SEED["cars"])


def test_demoa_60_minutes_late_sends_g11_and_g12_to_cabs():
    guests = _guests_with_delay("DEMOA", 60)
    result = plan(guests, SEED["cars"], [])

    assert result["cabGuestIds"] == ["G11", "G12"]
    assert "C2 reassigned: elder waiting" in result["reasons"]
    _assert_valid_plan(result, guests, SEED["cars"])


def test_demoa_120_minutes_late_is_picked_up_at_0700():
    guests = _guests_with_delay("DEMOA", 120)
    result = plan(guests, SEED["cars"], [])

    assert result["cabGuestIds"] == []
    assert any(
        trip["carId"] == "C1"
        and trip["guestIds"] == ["G01", "G02", "G03", "G04"]
        and trip["pickupAt"] == "2026-12-20T07:00:00+05:30"
        for trip in result["trips"]
    )
    _assert_valid_plan(result, guests, SEED["cars"])


def test_elder_is_chosen_over_adult_for_one_seat():
    guests = [
        {
            "id": "G02",
            "isElder": False,
            "scheduledArrival": "2026-12-20T05:00:00+05:30",
            "delayMinutes": 0,
        },
        {
            "id": "G01",
            "isElder": True,
            "scheduledArrival": "2026-12-20T05:00:00+05:30",
            "delayMinutes": 0,
        },
    ]
    cars = [{"id": "C1", "seats": 1, "freeAt": "2026-12-20T04:30:00+05:30"}]
    result = plan(guests, cars, [])

    assert result["trips"][0]["guestIds"] == ["G01"]
    assert result["cabGuestIds"] == ["G02"]
    _assert_valid_plan(result, guests, cars)


def test_started_trip_is_unchanged_and_its_car_returns_after_30_minutes():
    guests = [
        {
            "id": "G01",
            "isElder": True,
            "scheduledArrival": "2026-12-20T05:00:00+05:30",
            "delayMinutes": 0,
        },
        {
            "id": "G02",
            "isElder": False,
            "scheduledArrival": "2026-12-20T06:00:00+05:30",
            "delayMinutes": 0,
        },
    ]
    cars = [{"id": "C1", "seats": 4, "freeAt": "2026-12-20T04:30:00+05:30"}]
    started_trip = {
        "id": "T1",
        "carId": "C1",
        "guestIds": ["G01"],
        "pickupAt": "2026-12-20T05:00:00+05:30",
        "status": "started",
        "driverNote": "Keep this trip unchanged",
    }

    result = plan(guests, cars, [started_trip])

    assert result["trips"][0] == started_trip
    next_trip = next(
        trip
        for trip in result["trips"]
        if trip["carId"] == "C1" and trip["status"] != "started"
    )
    assert datetime.fromisoformat(next_trip["pickupAt"]) >= (
        datetime.fromisoformat(started_trip["pickupAt"]) + timedelta(minutes=60)
    )
    _assert_valid_plan(result, guests, cars)
