import sys
from pathlib import Path

import boto3
import pytest
from moto import mock_aws


sys.path.insert(0, str(Path(__file__).parents[1] / "src"))


@pytest.fixture
def dynamodb_table(monkeypatch):
    with mock_aws():
        monkeypatch.setenv("DYNAMODB_TABLE", "PickupTable")
        monkeypatch.setenv("AWS_DEFAULT_REGION", "us-east-1")
        table = boto3.resource("dynamodb", region_name="us-east-1").create_table(
            TableName="PickupTable",
            KeySchema=[{"AttributeName": "pk", "KeyType": "HASH"}],
            AttributeDefinitions=[{"AttributeName": "pk", "AttributeType": "S"}],
            BillingMode="PAY_PER_REQUEST",
        )
        yield table
