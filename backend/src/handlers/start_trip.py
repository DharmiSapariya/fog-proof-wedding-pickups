from .responses import RESPONSES, respond


def handler(event, context):
    return respond(RESPONSES["start_trip"])
