# From a delay to a pickup

The frontend has three views of the same wedding. Guests report changes, the coordinator reviews the schedule, and drivers see approved work.

```mermaid
flowchart LR
  UI[React frontend] --> API[API Gateway]
  API --> L[Python Lambda handlers]
  L <--> DB[(DynamoDB)]
  L --> SF[Step Functions approval wait]
  SF --> APPLY[Apply approved plan]
  APPLY --> DB
```

## Planning

[`planner.py`](../backend/src/planner.py) builds a schedule from guests, cars, and started trips. It selects the earliest available car and the earliest-ready waiting guest, groups eligible arrivals within 20 minutes, and prioritizes elders when assigning seats. Station travel takes 30 minutes each way. Guests a car cannot reach within the window are flagged for a cab.

Started trips are carried forward. Planning starts from the original car availability plus those trips, rather than repeatedly modifying the previous proposal. Reported delay is total lateness, not an increment.

## Approval and edits

Current and pending plans are separate. Step Functions waits for a coordinator approval callback before applying a proposal. DynamoDB version checks and plan identifiers help reject conflicting writes and approvals for superseded plans.

The coordinator can edit a proposal. [`plan_validation.py`](../backend/src/plan_validation.py) checks assignments, seat counts, timing, and started trips. Later delays flag an edited proposal for replanning rather than silently replacing the edits.

## Language and external data

[`delay_reader.py`](../backend/src/ai/delay_reader.py) parses delay messages with rules and an optional model fallback. Unclear messages require clarification. Scheduling remains in the deterministic planner.

The optional train checker uses RailRadar, with keys read from SSM Parameter Store. Its EventBridge schedule is disabled by default. Ticket extraction and driver-message generation remain unimplemented in their respective AI modules.

## Local sample versus backend

The frontend sample uses in-memory state and recorded planning fixtures. It demonstrates the UI workflow without invoking Lambda, DynamoDB, Step Functions, or a live model. Backend behavior should be checked separately with the tests in [`backend/tests/`](../backend/tests/).

Infrastructure is defined in [`backend/template.yaml`](../backend/template.yaml). API request and response examples are in [`samples/`](../samples/). The original build specification remains in [`PLAN.md`](../PLAN.md).
