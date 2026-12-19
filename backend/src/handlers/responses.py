import json
from decimal import Decimal


BOARD = {
    "version": 1,
    "date": "2026-12-20",
    "timezone": "+05:30",
    "guests": [
        {"id": "G01", "name": "Aarav Mehta", "train": "DEMOA", "arrival": "2026-12-20T05:00:00+05:30", "elder": True},
        {"id": "G02", "name": "Isha Kapoor", "train": "DEMOA", "arrival": "2026-12-20T05:00:00+05:30", "elder": False},
        {"id": "G03", "name": "Kabir Shah", "train": "DEMOA", "arrival": "2026-12-20T05:00:00+05:30", "elder": False},
        {"id": "G04", "name": "Mira Joshi", "train": "DEMOA", "arrival": "2026-12-20T05:00:00+05:30", "elder": False},
        {"id": "G05", "name": "Neel Rao", "train": "DEMOB", "arrival": "2026-12-20T05:30:00+05:30", "elder": False},
        {"id": "G06", "name": "Tara Nair", "train": "DEMOB", "arrival": "2026-12-20T05:30:00+05:30", "elder": True},
        {"id": "G07", "name": "Dev Malhotra", "train": "DEMOB", "arrival": "2026-12-20T05:30:00+05:30", "elder": False},
        {"id": "G08", "name": "Anaya Das", "train": "DEMOB", "arrival": "2026-12-20T05:30:00+05:30", "elder": False},
        {"id": "G09", "name": "Rohan Iyer", "train": "DEMOC", "arrival": "2026-12-20T06:00:00+05:30", "elder": False},
        {"id": "G10", "name": "Leela Menon", "train": "DEMOC", "arrival": "2026-12-20T06:00:00+05:30", "elder": True},
        {"id": "G11", "name": "Arjun Bose", "train": "DEMOC", "arrival": "2026-12-20T06:00:00+05:30", "elder": False},
        {"id": "G12", "name": "Sana Khanna", "train": "DEMOC", "arrival": "2026-12-20T06:00:00+05:30", "elder": False},
    ],
    "cars": [
        {"id": "C1", "seats": 4, "driverId": "DRV01", "driverName": "Ravi Kumar"},
        {"id": "C2", "seats": 3, "driverId": "DRV02", "driverName": "Priya Singh"},
        {"id": "C3", "seats": 3, "driverId": "DRV03", "driverName": "Imran Ali"},
    ],
    "currentPlan": {"id": "PLAN-CURRENT", "status": "active", "assignments": []},
    "pendingPlan": {
        "id": "PLAN-001",
        "status": "pending",
        "assignments": [
            {"carId": "C1", "guestIds": ["G01", "G02", "G03", "G04"], "station": "Central Station"},
            {"carId": "C2", "guestIds": ["G05", "G06", "G07"], "station": "Central Station"},
            {"carId": "C3", "guestIds": ["G08", "G09", "G10"], "station": "Central Station"},
            {"carId": "C1", "guestIds": ["G11", "G12"], "station": "Central Station"},
        ],
    },
}

RESPONSES = {
    "delay": {"message": "Delay report received by the starter stub.", "delayId": "DELAY-001", "status": "stub"},
    "approve_plan": {"message": "Plan approval received by the starter stub.", "planId": "PLAN-001", "status": "stub"},
    "driver": {"id": "DRV01", "name": "Ravi Kumar", "carId": "C1", "job": None},
    "start_trip": {"message": "Trip start received by the starter stub.", "tripId": "TRIP-001", "status": "stub"},
    "ticket": {"message": "Ticket received by the starter stub.", "ticketId": "TICKET-001", "status": "stub"},
    "guest_train": {"message": "Train update received by the starter stub.", "guestId": "G01", "status": "stub"},
    "demo_replay": {"message": "Demo replay requested by the starter stub.", "status": "stub"},
    "demo_reset": {"message": "Demo reset requested by the starter stub.", "status": "stub"},
}

CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
    "Content-Type": "application/json",
}


def _json_default(value):
    if isinstance(value, Decimal):
        return int(value) if value % 1 == 0 else float(value)
    raise TypeError(f"Object of type {type(value).__name__} is not JSON serializable")


def respond(payload, status_code=200):
    return {
        "statusCode": status_code,
        "headers": CORS_HEADERS,
        "body": json.dumps(payload, default=_json_default),
    }
