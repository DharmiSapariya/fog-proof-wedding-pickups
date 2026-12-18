from datetime import datetime, timedelta


TRAVEL_TIME = timedelta(minutes=30)
PICKUP_WINDOW = timedelta(minutes=20)


def _time(value):
    return datetime.fromisoformat(value)


def plan(guests, cars, locked_trips):
    waiting = {guest["id"]: guest for guest in guests}
    guest_order = {guest["id"]: index for index, guest in enumerate(guests)}
    available_at = {car["id"]: _time(car["freeAt"]) for car in cars}
    trips = []
    reasons = []
    used_trip_ids = set()

    for trip in locked_trips:
        if trip.get("status") != "started":
            continue
        trips.append(dict(trip))
        used_trip_ids.add(trip["id"])
        for guest_id in trip.get("guestIds", []):
            waiting.pop(guest_id, None)
        if trip["carId"] in available_at:
            trip_free_at = _time(trip["pickupAt"]) + TRAVEL_TIME
            available_at[trip["carId"]] = max(
                available_at[trip["carId"]], trip_free_at
            )

    cab_guest_ids = []
    next_trip_number = 1

    while waiting:
        car = min(cars, key=lambda item: (available_at[item["id"]], item["id"]))
        car_free_at = available_at[car["id"]]
        station_arrival = car_free_at + TRAVEL_TIME
        anchor = min(
            waiting.values(),
            key=lambda guest: (
                _time(guest["scheduledArrival"])
                + timedelta(minutes=guest.get("delayMinutes", 0)),
                not guest.get("isElder", False),
                guest["id"],
            ),
        )
        anchor_ready = _time(anchor["scheduledArrival"]) + timedelta(
            minutes=anchor.get("delayMinutes", 0)
        )

        if station_arrival > anchor_ready + PICKUP_WINDOW:
            cab_guest_ids.append(anchor["id"])
            reasons.append(
                f'{anchor["id"]} sent to a cab: {car["id"]} cannot arrive within 20 minutes'
            )
            del waiting[anchor["id"]]
            continue

        candidates = [
            guest
            for guest in waiting.values()
            if _time(guest["scheduledArrival"])
            + timedelta(minutes=guest.get("delayMinutes", 0))
            <= anchor_ready + PICKUP_WINDOW
        ]
        candidates.sort(
            key=lambda guest: (
                not guest.get("isElder", False),
                _time(guest["scheduledArrival"])
                + timedelta(minutes=guest.get("delayMinutes", 0)),
                guest["id"],
            )
        )
        chosen = candidates[: car["seats"]]
        if any(guest.get("isElder", False) and guest["id"] != anchor["id"] for guest in chosen):
            reasons.append(f'{car["id"]} reassigned: elder waiting')

        pickup_at = max(
            station_arrival,
            max(
                _time(guest["scheduledArrival"])
                + timedelta(minutes=guest.get("delayMinutes", 0))
                for guest in chosen
            ),
        )
        while f"T{next_trip_number}" in used_trip_ids:
            next_trip_number += 1
        trip_id = f"T{next_trip_number}"
        used_trip_ids.add(trip_id)
        next_trip_number += 1

        chosen.sort(key=lambda guest: guest_order[guest["id"]])
        trips.append(
            {
                "id": trip_id,
                "carId": car["id"],
                "guestIds": [guest["id"] for guest in chosen],
                "pickupAt": pickup_at.isoformat(),
                "status": "planned",
            }
        )
        available_at[car["id"]] = pickup_at + TRAVEL_TIME
        for guest in chosen:
            del waiting[guest["id"]]

    return {
        "trips": trips,
        "cabGuestIds": cab_guest_ids,
        "reasons": reasons,
    }
