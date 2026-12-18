import os
import time

import boto3


def handler(event, context):
    plan_id = event["planId"]
    table = boto3.resource("dynamodb").Table(os.environ["DYNAMODB_TABLE"])
    table.put_item(
        Item={
            "pk": f"TOKEN#{plan_id}",
            "taskToken": event["taskToken"],
            "ttl": int(time.time()) + 7200,
        }
    )
    return {"status": "ready"}
