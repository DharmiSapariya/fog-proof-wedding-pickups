import pytest

from handlers import demo_reset
from state import StateVersionConflict, read_state, write_state


def test_write_state_rejects_old_version(dynamodb_table):
    demo_reset.handler({}, None)
    current_state = read_state()

    updated_state = write_state(current_state, expected_version=1)
    assert updated_state["version"] == 2

    with pytest.raises(StateVersionConflict, match="State version mismatch"):
        write_state(current_state, expected_version=1)
