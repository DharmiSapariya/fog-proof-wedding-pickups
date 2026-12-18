from datetime import datetime

from state import read_state

from .responses import respond


def handler(event, context):
    state = read_state()
    if state is None:
        return respond({"error": "State not found"}, 404)

    car_id = (event.get("pathParameters") or {}).get("id")
    car = next((item for item in state["cars"] if item["id"] == car_id), None)
    if car is None:
        return respond({"error": "Unknown car"}, 404)

    guest_names = {guest["id"]: guest["name"] for guest in state["guests"]}
    trips = [
        {
            "id": trip["id"],
            "pickupAt": trip["pickupAt"],
            "guests": [
                guest_names[guest_id]
                for guest_id in trip.get("guestIds", [])
                if guest_id in guest_names
            ],
            "status": trip["status"],
            "message": "",
        }
        for trip in state["currentPlan"]["trips"]
        if trip["carId"] == car_id
    ]
    trips.sort(key=lambda trip: datetime.fromisoformat(trip["pickupAt"]))
    return respond({"driverName": car["driverName"], "trips": trips})
