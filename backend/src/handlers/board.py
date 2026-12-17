from .responses import BOARD, respond


def handler(event, context):
    return respond(BOARD)
