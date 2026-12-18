from .delay_service import apply_delay


def handler(event, context):
    return apply_delay(event, by_guest=False)
