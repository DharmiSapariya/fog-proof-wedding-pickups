import json
import math
import os
import socket
import urllib.error
import urllib.parse
import urllib.request

import boto3

from state import StateVersionConflict, read_state, write_state

from .delay_service import replace_pending_plan


_RAILRADAR_PARAMETER = "/lene/railradar-key"
_RAILRADAR_URL = "https://api.railradar.in/v1/trains/{}/live?haltsOnly=true"
_railradar_key = None


class _NoRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, response, code, message, headers, url):
        return None


_url_opener = urllib.request.build_opener(_NoRedirectHandler())


class RailRadarError(Exception):
    pass


def _urlopen(request, timeout):
    return _url_opener.open(request, timeout=timeout)


def _get_railradar_key():
    global _railradar_key
    if _railradar_key is None:
        _railradar_key = boto3.client("ssm").get_parameter(
            Name=_RAILRADAR_PARAMETER,
            WithDecryption=True,
        )["Parameter"]["Value"]
    return _railradar_key


def _read_train_delay(train_number, destination_station, key):
    url = _RAILRADAR_URL.format(urllib.parse.quote(train_number, safe=""))
    request = urllib.request.Request(
        url,
        headers={"Authorization": "Bearer " + key},
    )
    try:
        with _urlopen(request, timeout=5) as response:
            payload = json.loads(response.read())
    except urllib.error.HTTPError as error:
        raise RailRadarError(
            f"RailRadar returned HTTP {error.code}."
        ) from error
    except (TimeoutError, socket.timeout) as error:
        raise RailRadarError("RailRadar request timed out.") from error
    except urllib.error.URLError as error:
        if isinstance(error.reason, (TimeoutError, socket.timeout)):
            raise RailRadarError("RailRadar request timed out.") from error
        raise RailRadarError("RailRadar request failed.") from error
    except (OSError, ValueError, UnicodeDecodeError) as error:
        raise RailRadarError("RailRadar response could not be read.") from error

    if not isinstance(payload, dict):
        raise RailRadarError("RailRadar returned an invalid response.")
    data = payload.get("data")
    if payload.get("success") is not True or not isinstance(data, dict):
        raise RailRadarError("RailRadar returned an invalid response.")
    if data.get("isLive") is not True:
        raise RailRadarError("Train is not live in RailRadar.")

    route = data.get("route")
    if not isinstance(route, list):
        raise RailRadarError("RailRadar response is missing destination delay.")
    destination = next(
        (
            stop
            for stop in route
            if isinstance(stop, dict)
            and stop.get("stationCode") == destination_station
        ),
        None,
    )
    if destination is None:
        raise RailRadarError("RailRadar response is missing destination delay.")
    delay = destination.get("delayArrival")
    if (
        isinstance(delay, bool)
        or not isinstance(delay, (int, float))
        or not math.isfinite(delay)
        or int(delay) != delay
    ):
        raise RailRadarError("RailRadar response is missing destination delay.")
    return max(0, min(1440, int(delay)))


def _record_warning(state, warning):
    updated_state = dict(state)
    warnings = state.get("warnings")
    warnings = list(warnings) if isinstance(warnings, list) else []
    updated_state["warnings"] = [*warnings, warning][-5:]
    try:
        return write_state(updated_state, state["version"])
    except StateVersionConflict:
        latest_state = read_state()
        if latest_state is None:
            return None
        warnings = latest_state.get("warnings")
        warnings = list(warnings) if isinstance(warnings, list) else []
        latest_state["warnings"] = [*warnings, warning][-5:]
        try:
            return write_state(latest_state, latest_state["version"])
        except StateVersionConflict:
            return None


def handler(event, context):
    state = read_state()
    if state is None:
        return

    train_numbers = dict.fromkeys(
        guest.get("trainNumber")
        for guest in state.get("guests", [])
        if isinstance(guest.get("trainNumber"), str)
        and guest.get("trainNumber")
        and not guest["trainNumber"].startswith("DEMO")
    )
    if not train_numbers:
        return

    try:
        key = _get_railradar_key()
    except Exception:
        key = None

    destination_station = os.environ.get("DESTINATION_STATION")
    for train_number in train_numbers:
        if key is None:
            warning = "RailRadar credentials are unavailable."
            _record_warning(state, warning)
            state = read_state() or state
            continue
        if not destination_station:
            warning = "Destination station is not configured."
            _record_warning(state, warning)
            state = read_state() or state
            continue

        try:
            delay_minutes = _read_train_delay(
                train_number, destination_station, key
            )
        except RailRadarError as error:
            _record_warning(
                state, f"Train {train_number}: {error}"
            )
            state = read_state() or state
            continue

        matching_guests = [
            guest
            for guest in state.get("guests", [])
            if guest.get("trainNumber") == train_number
        ]
        if not any(
            abs(delay_minutes - int(guest.get("delayMinutes", 0))) > 15
            for guest in matching_guests
        ):
            continue

        guests = [dict(guest) for guest in state["guests"]]
        for guest in guests:
            if guest.get("trainNumber") == train_number:
                guest["delayMinutes"] = delay_minutes
        try:
            pending_plan = replace_pending_plan(state, guests)
        except Exception:
            _record_warning(
                state, f"Train {train_number}: replan failed."
            )
            state = read_state() or state
            continue

        state = dict(state)
        state["guests"] = guests
        state["pendingPlan"] = pending_plan
        state["version"] = int(state["version"]) + 1
