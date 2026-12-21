<div align="center">

# Lene Aa Rahe Hain

*“We're coming to pick you up.”*

**Train delays change. Wedding pickups need to keep up.**

A serverless pickup scheduler with deterministic planning, coordinator approval, and separate guest and driver views.

**Built for [Winter Hacks](https://wemakedevs.org/aws/winter)**  
WeMakeDevs Bharat Builds Tour · In collaboration with AWS Builder Center  
December 17–20, 2026 · Built by **[Venkat](https://github.com/Luffy-nani)** and **[Dharmi](https://github.com/DharmiSapariya)**

[Live application](https://fog-proof-wedding-pickups.amplify.app/) · [Local setup](#run-locally) · [Architecture](#system-architecture) · [API](#api-reference)

</div>

![Lene Aa Rahe Hain landing page: Fog on the tracks. Nobody left waiting.](docs/images/home.png)

## The problem

It's 5 AM during wedding season. One train is two hours late, some guests are already at the station, and three drivers are waiting for instructions. The family member handling transport has to rebuild the schedule, check who can share a car, and call everyone again.

This project gives that person a shared pickup board. A guest reports a delay. The backend calculates a proposal. The coordinator reviews it against the current schedule and approves the change. Drivers then see the approved jobs.

The prototype uses one wedding, one station, twelve guests, and three cars. That small scope makes the scheduling decisions visible enough to inspect and test.

### Explore the repository

[Product flow](#three-roles-one-pickup-plan) · [Architecture](#system-architecture) · [Approval sequence](#from-delay-to-approved-plan) · [Planner](#how-the-planner-works) · [State and conflicts](#state-and-concurrent-updates) · [Demo](#try-the-workflow) · [Setup](#run-locally) · [Tests](#verification) · [Limits](#current-limits)

## Three roles, one pickup plan

| Role | Screen | Responsibility |
| --- | --- | --- |
| Guest | `/guest` | Select their name and report a delay by message or explicit minutes. |
| Coordinator | `/coordinator` | Compare current and proposed schedules, edit assignments, replan, and approve. |
| Driver | `/driver/C1` | Read approved pickups and mark a trip as started. C2 and C3 have equivalent views. |

```mermaid
flowchart LR
  G[Guest reports a delay] --> P[Backend proposes pickups]
  P --> C{Coordinator review}
  C -->|Adjust assignments| E[Validate edited proposal]
  E --> C
  C -->|Approve| A[Apply the approved plan]
  A --> D[Driver sees updated jobs]
  D --> S[Start trip]
  S --> L[Preserve this trip in future plans]
  classDef input fill:#eef3e7,stroke:#788660,color:#253021
  classDef review fill:#fff0d4,stroke:#b88d43,color:#46351b
  classDef result fill:#e7eff6,stroke:#708ca5,color:#223547
  class G,P input
  class C,E review
  class A,D,S,L result
```

A reported delay is not a dispatch instruction. `currentPlan` remains active while `pendingPlan` is being reviewed.

## System architecture

```mermaid
flowchart TB
  subgraph Client[Browser]
    UI[React / Vite / Tailwind]
  end
  AMP[AWS Amplify hosting] -->|Serves frontend| UI
  UI -->|REST requests| API[Amazon API Gateway]
  API --> H[Python 3.12 Lambda handlers]
  H --> PARSE[Delay interpretation]
  PARSE --> PLAN[Deterministic Python planner]
  PLAN --> H
  H <--> DB[(DynamoDB: state and approval tokens)]
  H -->|Start execution / approve| SF[AWS Step Functions]
  SF --> SAVE[Save task token]
  SAVE --> DB
  SF --> APPLY[Apply matching pending plan]
  APPLY --> DB
  subgraph Optional[Optional live train updates]
    EV[EventBridge schedule] --> CHECK[Train-check Lambda]
    CHECK <--> R[RailRadar API]
    CHECK --> SSM[SSM Parameter Store]
    CHECK <--> DB
    CHECK -->|Start approval for proposal| SF
  end
```

| Component | Job in this repository |
| --- | --- |
| React, Vite, Tailwind | Landing page and the three role views. |
| Amplify | Hosts the frontend bundle. |
| API Gateway | Routes HTTP requests to backend functions. |
| Python Lambda handlers | Validate inputs, read state, run planning, and process approvals and trip starts. |
| DynamoDB | Stores the wedding state and task-token records. Conditional writes check the state version. |
| Step Functions Standard | Waits for a coordinator callback, then invokes the plan-application function. |
| EventBridge + RailRadar | Optional scheduled arrival checks; disabled by default. |
| SSM Parameter Store | Stores integration credentials outside the source code. |
| AWS SAM | Defines backend infrastructure in [`backend/template.yaml`](backend/template.yaml). |

The language layer interprets a message into minutes. Vehicle allocation remains in [`planner.py`](backend/src/planner.py); a model does not choose the schedule.

## From delay to approved plan

```mermaid
sequenceDiagram
  actor Guest
  participant API as API Gateway / Lambda
  participant DB as DynamoDB
  participant WF as Step Functions
  actor Coordinator
  participant Driver as Driver page

  Guest->>API: POST /delays
  API->>API: Parse and validate delay
  API->>API: Update affected train's guests and plan pickups
  API->>DB: Save pendingPlan with expected version
  API->>WF: StartExecution(planId)
  WF->>API: SaveToken(planId, taskToken)
  API->>DB: Store TOKEN#planId
  Note over WF: Wait for callback, up to one hour
  Coordinator->>API: GET /board
  API-->>Coordinator: currentPlan and pendingPlan
  Coordinator->>API: POST /plans/{id}/approve
  API->>DB: Check pending plan and read its token
  API->>WF: SendTaskSuccess(taskToken)
  API-->>Coordinator: 202 applying
  WF->>API: ApplyPlan(planId)
  API->>DB: Recheck plan ID and conditionally apply
  Driver->>API: GET /drivers/C1
  API-->>Driver: Approved assignments
```

The approval response means **application has started**, not that the database update is already complete. The coordinator UI waits for the applied state before reporting success.

The workflow uses `lambda:invoke.waitForTaskToken`. Step Functions holds the wait; a Lambda function does not remain running for the hour. Token records have a two-hour TTL. Expiry of a workflow does not imply that a proposal was applied.

## How the planner works

For each guest:

```text
ready_at = scheduled_arrival + reported_delay
```

`reported_delay` is the train's total lateness. Sending the same two-hour delay twice does not turn it into four hours.

```mermaid
flowchart TD
  INPUT[Guests, original car availability, started trips] --> LOCK[Preserve started trips and reserve their cars]
  LOCK --> WAIT{Guests still waiting?}
  WAIT -->|No| DONE[Return trips, cab flags, and reasons]
  WAIT -->|Yes| CAR[Choose earliest available car]
  CAR --> ANCHOR[Choose earliest-ready guest; elder wins a tie]
  ANCHOR --> REACH{Car reaches guest within 20 minutes?}
  REACH -->|No| CAB[Flag anchor guest for a cab]
  CAB --> WAIT
  REACH -->|Yes| GROUP[Collect arrivals within the anchor's 20-minute window]
  GROUP --> SEATS[Prioritize elders and fill available seats]
  SEATS --> PICK[Pickup after both car and selected guests are ready]
  PICK --> RETURN[Reserve car until 30 minutes after pickup]
  RETURN --> WAIT
```

The venue-to-station journey is fixed at **30 minutes each way**. The planner recomputes from original car availability and started trips, rather than repeatedly shifting the previous proposal.

### Worked example: DEMOA is two hours late

This scenario comes from the seed wedding and is covered by the planner tests. Times below are in IST.

| Pickup | Original schedule | Proposed schedule |
| --- | --- | --- |
| 05:00 | C1 collects DEMOA guests | No pickup |
| 05:30 | C2 and C3 collect DEMOB guests | C1 collects DEMOB guests |
| 06:00 | C1 collects DEMOC guests | C2 and C3 collect DEMOC guests |
| 07:00 | No pickup | C1 collects DEMOA guests |

This case needs no cabs. With a 60-minute DEMOA delay, the test fixture instead flags G11 and G12 for a cab. Available seats alone are not enough: car return times also affect whether a pickup can be served.

The cab result is a recommendation for the coordinator to arrange transport. The app does not book or pay for a cab.

## State and concurrent updates

DynamoDB stores the wedding in a `STATE` item. Keeping this prototype's schedule together lets updates use one expected version.

| Field or record | Purpose |
| --- | --- |
| `version` | Incremented on state writes; used in conditional write checks. |
| `guests`, `cars` | Arrival data, delay values, elder flags, seats, and vehicle information. |
| `currentPlan` | Assignments currently available to drivers. |
| `pendingPlan` | Proposal awaiting review; includes its ID, trips, reasons, and cab flags. |
| `edited`, `needsReplan` | Track manual proposal changes and whether later delays require another review. |
| `TOKEN#planId` | Separate record containing the approval task token and TTL. |

```mermaid
flowchart LR
  ACTIVE[Current plan remains active] --> DELAY[New delay]
  DELAY --> EDITED{Pending plan manually edited?}
  EDITED -->|No| NEW[Create replacement proposal]
  EDITED -->|Yes| KEEP[Keep edits; set needsReplan]
  KEEP --> REPLAN[Coordinator requests replan]
  REPLAN --> NEW
  NEW --> REVIEW[Review pending plan]
  REVIEW --> APPROVE[Approve matching plan ID]
  APPROVE --> APPLY[Apply with version check]
  APPLY --> ACTIVE
```

### Failure paths worth knowing

- **Concurrent write:** an expected-version mismatch rejects the update rather than overwriting another change.
- **Superseded approval:** the approval handler rejects a plan that is no longer pending. The apply handler checks the plan ID again before writing.
- **Token not ready:** approval returns `409` with a retry message if its task token has not yet been stored.
- **Workflow startup failure:** the delay service attempts a conditional rollback to the previous guest and pending-plan state. A concurrent change can prevent that rollback; it is reported as an error.
- **Manual edit followed by a delay:** the edit is retained and marked for replanning. The proposal is not silently replaced.
- **Started trip:** it is carried into later plans unchanged. The planner accounts for when that car becomes available again.

These checks address consistency. They do not replace authentication or role-based access control, which are not implemented in this prototype.

## Delay interpretation

The backend accepts explicit minutes or a short natural-language message. All guests on the affected train receive the updated total delay.

| Input | Backend interpretation |
| --- | --- |
| `train 2 ghante late hai` | 120 minutes |
| `aadha ghanta late` | 30 minutes |
| `dedh ghanta` | 90 minutes |
| `1 ghanta 20 minute` | 80 minutes |
| `2-3 ghante` | Uses the upper bound and supplies a note |
| `late ho jayega` | Requests clarification without changing the plan |

Messages are limited to 300 characters. Explicit delay values must be whole numbers from 0 to 1440. The optional Strands model path is a fallback for interpretation; its output is validated before scheduling.

The frontend sample implements a narrower set of messages and fixture combinations. It is not an offline copy of every backend capability.

## Try the workflow

1. Open the app and choose **Guest → Aarav Mehta**.
2. Send `train 2 ghante late hai`.
3. Switch to **Coordinator** and compare the approved and proposed pickups.
4. Choose **Approve plan**, confirm, and wait for the applied message.
5. Switch to **Driver → C1** to inspect the approved jobs.
6. Choose **Start trip** to mark the next journey as underway.

Use the local sample for a repeatable walkthrough. On a connected deployment, these actions change its shared demo state.

## Run locally

Use **Node.js 22.12+** for the frontend. Sample mode does not require AWS credentials.

```bash
cd frontend
npm ci
cp .env.example .env
```

Edit `frontend/.env`:

```dotenv
VITE_USE_SAMPLES=true
VITE_API_URL=
```

Start Vite:

```bash
npm run dev
```

Navigate between roles in the same browser tab. Sample state lives in memory; a full reload resets it.

| Capability | Local sample | Connected backend |
| --- | --- | --- |
| Guest / coordinator / driver screens | Available | Available |
| Planning | Prepared fixtures | Python planner |
| State | Browser memory | DynamoDB |
| Approval | Simulated locally | Step Functions callback workflow |
| Delay parsing | Limited sample rules | Backend rules and optional model fallback |
| Train checks | No live lookup | Optional RailRadar integration |
| Ticket extraction | Not demonstrated | Unimplemented reader |

### Connect and deploy

Set `VITE_USE_SAMPLES=false` and `VITE_API_URL` to the API base URL, then restart or rebuild the frontend.

For the backend, use Python 3.12 and the AWS SAM CLI:

```bash
cd backend
python -m pip install -r requirements-dev.txt
sam build
sam deploy --guided --region ap-south-1
```

Supply `DestinationStation` when prompted. Initialize a **fresh demo deployment** with `POST /demo/reset`; this replaces demo state. Amplify uses `frontend` as the app root and `dist` as the build output. Nested routes must resolve to `index.html`.

See [setup and deployment](docs/setup.md) for optional integrations and cleanup. `sam local start-api` runs handlers locally but does not provide a complete offline substitute for their AWS resources.

## API reference

Requests and responses use JSON. Example payloads are in [`samples/`](samples/).

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/board` | Read guests, cars, current plan, and pending plan. |
| POST | `/delays` | Report a guest's delay by message or minutes. |
| POST | `/demo/replay` | Report a delay using a train number. |
| PUT | `/plans/{id}` | Save edits to a pending proposal. |
| POST | `/plans/replan` | Rebuild the proposal from current arrivals. |
| POST | `/plans/{id}/approve` | Resume approval for the matching pending plan. |
| GET | `/drivers/{id}` | Read a car's approved jobs. |
| POST | `/trips/{id}/start` | Mark a trip as started. |
| POST | `/demo/reset` | Restore the sample wedding. |
| POST | `/guests/{id}/train` | Save a guest's train number and date. |
| POST | `/tickets` | Ticket-reading endpoint; reader unfinished. |

Example delay request:

```http
POST /delays
Content-Type: application/json

{
  "guestId": "G01",
  "message": "train 2 ghante late hai"
}
```

A valid delay returns its interpreted minutes and the pending proposal. A vague message can return a clarification response instead. Invalid input uses `400`; unknown guests or trains use `404`; state conflicts or stale approvals use `409`. Approval returns `202` while application is in progress.

## Verification

| Area | Cases covered by repository tests |
| --- | --- |
| Planner | Seed schedule, delayed arrivals, elder priority, cab fallback, started-trip preservation. |
| Delay handling | Validation, parsing, repeated total-delay reports, clarification, and conflict paths. |
| Approval | Pending-plan checks, application, and state handling. |
| Coordinator edits | Valid assignments, capacity and timing constraints, and edit/replan behavior. |
| Driver workflow | Trip starts and preservation of started work. |
| Train integration | Guest train updates and live-check behavior. |

Run checks from the repository root:

```bash
(cd backend && python -m pip install -r requirements-dev.txt && python -m pytest)
(cd backend && sam validate --lint && sam build)
(cd frontend && npm ci && npm run lint && npm run build)
```

[GitHub Actions](.github/workflows/ci.yml) runs backend tests, SAM validation/build, and the frontend build. The table describes the checked-in test coverage; it is not a claim that the deployed service was freshly audited or that this documentation update reran the suite.

## Repository map

```text
frontend/
  src/pages/             Guest, coordinator, driver, and landing screens
  src/api.js             Backend / sample-mode selection
  src/mock-api.js        In-memory sample implementation
  public/demo-fixtures.json
backend/
  src/planner.py         Deterministic pickup scheduling
  src/plan_validation.py Coordinator edit validation
  src/state.py           Versioned DynamoDB reads and writes
  src/handlers/          API and workflow functions
  src/ai/                Delay parser and unfinished reader/message modules
  tests/                 Backend tests
  template.yaml          SAM infrastructure and approval state machine
docs/                    Setup and architecture notes
samples/                 API request and response examples
PLAN.md                  Original build specification
```

## Current limits

- One wedding and one station, with a fixed sample fleet and guest list.
- Fixed travel times; no traffic estimates or GPS tracking.
- No login or role-based authorization. Anyone with access can approve a plan.
- Train information is unofficial; scheduled checks are optional and disabled by default.
- Ticket extraction and generated driver messages are unfinished.
- Cab flags require a person to arrange the actual booking.

The next development priorities are coordinator authentication, real journey-time estimates, ticket extraction, and separate state for multiple weddings. The existing separation between input interpretation, planning, and approval provides a starting point for those changes.

---

Built by **[Venkat](https://github.com/Luffy-nani)** and **[Dharmi](https://github.com/DharmiSapariya)** · Built for **Winter Hacks**, WeMakeDevs × AWS Builder Center.
