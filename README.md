# Lene Aa Rahe Hain: Fog-Proof Wedding Pickups

[![CI](https://github.com/Luffy-nani/fog-proof-wedding-pickups/actions/workflows/ci.yml/badge.svg)](https://github.com/Luffy-nani/fog-proof-wedding-pickups/actions/workflows/ci.yml)

Train delayed by fog → new pickup plan → coordinator approves → drivers see the new jobs.

## Scope

- 1 wedding, 1 station, 3 cars, 12 guests
- No login, payments, GPS or chat

## Users

| View | Does | Route |
| --- | --- | --- |
| Guest | Reports a delay | `/guest` |
| Coordinator | Compares plans, edits, approves | `/coordinator` |
| Driver | Sees approved pickups, starts trip | `/driver/C1` |

## Flow

```mermaid
flowchart LR
    A[Guest reports delay] --> B[Delay reader]
    B --> C[Planner builds new plan]
    C --> D[Pending plan]
    D --> E{Coordinator approves?}
    E -- Yes --> F[Plan becomes current]
    F --> G[Driver sees new jobs]
    E -- No, edit --> D
```

## Architecture

```mermaid
flowchart LR
    FE[React frontend<br/>Guest / Coordinator / Driver] --> GW[API Gateway]
    GW --> L[Lambda handlers]
    L <--> DB[(DynamoDB<br/>one STATE item)]
    L --> SF[Step Functions<br/>approval wait]
    SF --> L
    EB[EventBridge<br/>every 10 min, off by default] --> L
    L --> RR[RailRadar<br/>live train delays]
    L -.only if rules fail.-> LLM[Gemini / OpenAI<br/>optional]
```

## Approval sequence

```mermaid
sequenceDiagram
    actor G as Guest
    participant API
    participant SF as Step Functions
    actor C as Coordinator
    actor D as Driver
    G->>API: Delay message
    API->>API: Plan, save as pending
    API->>SF: Start and wait
    C->>API: Approve
    API->>SF: Release
    SF->>API: Apply plan
    D->>API: Get jobs
    API-->>D: Approved jobs only
```

## Planner rules

- Travel: 30 min each way
- Started trips never change
- Earliest-free car goes first
- Group guests ready within 20 min of each other
- Elders are seated first
- Too late to reach in time: guest gets a cab

## Example: DEMOA 2 hours late

| Time | On time | After delay |
| --- | --- | --- |
| 05:00 | C1: DEMOA | none |
| 05:30 | C2, C3: DEMOB | C1: DEMOB |
| 06:00 | C1: DEMOC | C2, C3: DEMOC |
| 07:00 | none | C1: DEMOA |

## Delay messages

| Message | Result |
| --- | --- |
| `train 2 ghante late hai` | 120 min |
| `aadha ghanta late` | 30 min |
| `late ho jayega` | Asks for minutes |

- English, Hindi, Hinglish handled by rules
- Model fallback off by default (`MODEL_PROVIDER=none`)

## API

| Endpoint | Purpose |
| --- | --- |
| `GET /board` | Full state |
| `POST /delays` | Report delay |
| `POST /demo/replay` | Delay by train |
| `PUT /plans/{id}` | Edit pending plan |
| `POST /plans/replan` | Discard edits, replan |
| `POST /plans/{id}/approve` | Approve |
| `GET /drivers/{id}` | Car's jobs |
| `POST /trips/{id}/start` | Start trip |
| `POST /demo/reset` | Reset data |
| `POST /tickets` | Ticket reading (placeholder) |
| `POST /guests/{id}/train` | Save train (placeholder) |

## Run (no backend)

```bash
cd frontend
npm ci
npm run dev
```

- Uses sample data (`VITE_USE_SAMPLES=true`)
- Try: Guest → Aarav Mehta → "train 2 ghante late hai" → Coordinator → approve → Driver → start

## Run (with backend)

```bash
cd backend
python -m pip install -r requirements-dev.txt
sam build && sam local start-api      # http://127.0.0.1:3000

cd frontend
npm ci
cp .env.example .env                  # set VITE_API_URL
npm run dev
```

## Test and build

```bash
cd backend && python -m pytest && sam validate --lint && sam build
cd frontend && npm ci && npm run build
```

- CI runs the same on pull requests and pushes to `main`

## Deploy

```bash
cd backend
sam build
sam deploy --guided --region ap-south-1
```

- Then call `POST /demo/reset` once

## Optional: live train checks

- Off by default (RailRadar free plan: 500 requests/month)
- Station: `--parameter-overrides DestinationStation=NDLS`
- Key: SSM SecureString `/lene/railradar-key`
- Rule: `<stack-name>-live-train-checks`

```bash
aws events enable-rule  --name '<stack-name>-live-train-checks' --region ap-south-1
aws events disable-rule --name '<stack-name>-live-train-checks' --region ap-south-1
```

## Optional: model fallback

- Key: SSM SecureString `/lene/llm-key`
- Enable: `--parameter-overrides ModelProvider=gemini LlmModelId=gemini-2.5-flash`

## Status

| Feature | Status |
| --- | --- |
| Planner | Done |
| Delay reader | Done |
| Coordinator edit and approve | Done |
| Approval workflow | Done |
| Driver view | Done |
| Sample mode | Done |
| Live train checks | Done (off by default) |
| Ticket reading | Placeholder |
| Save train from ticket | Placeholder |
| Driver message text | Placeholder |

## Repo layout

```text
frontend/    React app and sample mode
backend/     SAM template, handlers, planner, tests
samples/     Example JSON
PLAN.md      Build plan
```
