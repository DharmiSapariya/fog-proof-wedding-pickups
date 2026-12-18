import os

import boto3
from botocore.exceptions import ClientError


class StateVersionConflict(Exception):
    pass


def _table():
    return boto3.resource("dynamodb").Table(os.environ["DYNAMODB_TABLE"])


def read_state():
    return _table().get_item(Key={"pk": "STATE"}).get("Item")


def write_state(state, expected_version):
    item = dict(state)
    item["pk"] = "STATE"
    if expected_version is None:
        item["version"] = 1
        condition = "attribute_not_exists(pk)"
        values = None
    else:
        item["version"] = expected_version + 1
        condition = "#version = :expected_version"
        values = {":expected_version": expected_version}

    arguments = {
        "Item": item,
        "ConditionExpression": condition,
    }
    if values is not None:
        arguments["ExpressionAttributeNames"] = {"#version": "version"}
        arguments["ExpressionAttributeValues"] = values

    try:
        _table().put_item(**arguments)
    except ClientError as error:
        if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
            raise StateVersionConflict(
                f"State version mismatch: expected {expected_version}"
            ) from error
        raise
    return item
