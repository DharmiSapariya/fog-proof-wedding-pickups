import re
from collections import Counter
from datetime import datetime, timedelta


_PICKUP_TIME = re.compile(
    r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?\+05:30$"
)
_TRAVEL_TIME = timedelta(minutes=30)
_MIN_TRIP_GAP = timedelta(minutes=60)
_MAX_WAIT = timedelta(minutes=20)


def _pickup_time(value, trip_id):
    if not isinstance(value, str) or not _PICKUP_TIME.fullmatch(value):
        raise ValueError(f"Trip {trip_id} pickupAt must be a valid ISO time with +05:30")
    try:
        return datetime.fromisoformat(value)
    except ValueError as error:
        raise ValueError(
            f"Trip {trip_id} pickupAt must be a valid ISO time with +05:30"
        ) from error


def validate_plan(body, state):
    if not isinstance(body, dict) or not isinstance(body.get("trips"), list):
        raise ValueError("trips must be a list")
    cab_guest_ids = body.get("cabGuestIds")
    if not isinstance(cab_guest_ids, list):
        raise ValueError("cabGuestIds must be a list")

    guests = {guest["id"]: guest for guest in state["guests"]}
    cars = {car["id"]: car for car in state["cars"]}
    trip_by_id = {}
    guest_counts = Counter()
    trip_times = {}
    warnings = []

    for trip in body["trips"]:
        if not isinstance(trip, dict):
            raise ValueError("Each trip must be an object")
        trip_id = trip.get("id")
        if not isinstance(trip_id, str) or not trip_id:
            raise ValueError("Each trip must have an id")
        if trip_id in trip_by_id:
            raise ValueError(f"Trip {trip_id} is listed more than once")
        trip_by_id[trip_id] = trip

        car_id = trip.get("carId")
        if not isinstance(car_id, str) or car_id not in cars:
            raise ValueError(f"Unknown car {car_id}")
        guest_ids = trip.get("guestIds")
        if not isinstance(guest_ids, list) or not guest_ids:
            raise ValueError(f"Trip {trip_id} must have at least one guest")
        for guest_id in guest_ids:
            if not isinstance(guest_id, str) or guest_id not in guests:
                raise ValueError(f"Unknown guest {guest_id}")
            guest_counts[guest_id] += 1
        if len(guest_ids) > cars[car_id]["seats"]:
            raise ValueError(f"Trip {trip_id} exceeds car {car_id}'s seats")

        pickup_at = _pickup_time(trip.get("pickupAt"), trip_id)
        trip_times[trip_id] = pickup_at
        ready_times = []
        for guest_id in guest_ids:
            guest = guests[guest_id]
            try:
                ready_at = datetime.fromisoformat(
                    guest["scheduledArrival"]
                ) + timedelta(minutes=int(guest.get("delayMinutes", 0)))
            except (TypeError, ValueError) as error:
                raise ValueError(f"Guest {guest_id} has an invalid scheduled arrival") from error
            ready_times.append(ready_at)
            waiting = pickup_at - ready_at
            if waiting > _MAX_WAIT:
                warnings.append(
                    f"Guest {guest_id} will wait {int(waiting.total_seconds() // 60)} minutes"
                )
        if ready_times and pickup_at < max(ready_times):
            raise ValueError(f"Trip {trip_id} pickupAt is earlier than a guest's ready time")

    started_trips = {
        trip["id"]: trip
        for trip in state["currentPlan"]["trips"]
        if trip.get("status") == "started"
    }
    for trip_id, started_trip in started_trips.items():
        edited_trip = trip_by_id.get(trip_id)
        if edited_trip is None:
            raise ValueError(f"Started trip {trip_id} cannot be removed")
        if any(
            edited_trip.get(key) != started_trip.get(key)
            for key in ("carId", "guestIds", "pickupAt")
        ):
            raise ValueError(f"Started trip {trip_id} cannot be changed or moved")

    for guest_id in cab_guest_ids:
        if not isinstance(guest_id, str) or guest_id not in guests:
            raise ValueError(f"Unknown guest {guest_id}")
        guest_counts[guest_id] += 1

    duplicates = [guest_id for guest_id, count in guest_counts.items() if count > 1]
    if duplicates:
        raise ValueError(f"Guest {duplicates[0]} is listed more than once")
    missing = [
        guest["id"] for guest in state["guests"] if guest["id"] not in guest_counts
    ]
    if missing:
        raise ValueError(f"Guest {missing[0]} is missing from the plan")

    trips_by_car = {car_id: [] for car_id in cars}
    for trip in body["trips"]:
        trips_by_car[trip["carId"]].append(trip)
    for car_id, trips in trips_by_car.items():
        trips.sort(key=lambda trip: trip_times[trip["id"]])
        if not trips:
            continue
        try:
            first_available = (
                datetime.fromisoformat(cars[car_id]["freeAt"]) + _TRAVEL_TIME
            )
        except (KeyError, TypeError, ValueError) as error:
            raise ValueError(f"Car {car_id} has an invalid freeAt time") from error
        first_trip = trips[0]
        if trip_times[first_trip["id"]] < first_available:
            raise ValueError(
                f"Car {car_id}'s first trip must be at least 30 minutes after freeAt"
            )
        for previous, following in zip(trips, trips[1:]):
            if (
                trip_times[following["id"]] - trip_times[previous["id"]]
                < _MIN_TRIP_GAP
            ):
                raise ValueError(
                    f"Car {car_id}'s trips must be at least 60 minutes apart"
                )

    return warnings
