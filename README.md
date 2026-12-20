<div align="center">

# 🌫️ Lene Aa Rahe Hain
### Fog-proof wedding pickups

**A train is late → a new pickup plan appears → the coordinator taps approve → every driver knows what to do.**

[![CI](https://github.com/Luffy-nani/fog-proof-wedding-pickups/actions/workflows/ci.yml/badge.svg)](https://github.com/Luffy-nani/fog-proof-wedding-pickups/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776ab?logo=python&logoColor=white)
![AWS SAM](https://img.shields.io/badge/AWS-SAM%20%7C%20Lambda%20%7C%20DynamoDB-ff9900?logo=amazonaws&logoColor=white)

[The problem](#-the-problem) · [Try it in 60 seconds](#-try-it-in-60-seconds) · [How it works](#-how-it-works) · [The planner](#-the-planner-in-one-picture) · [Architecture](#-architecture) · [API](#-api) · [Deploy](#-deploy-to-aws) · [Status](#-whats-done-and-whats-not)

</div>

---

## 😵 The problem

Fog delays trains in wedding season. One family member ends up on the phone reworking station pickups for 12 guests and 3 cars.

**This app does that job.** Guests report a delay (typed in English, Hindi or Hinglish, or read from live train data). The app proposes a new plan. A human approves it. Drivers see only approved jobs.

> Scope: one wedding, one station, 3 cars, 12 guests. No login, payments, GPS or chat.

## 🎭 Three people, three screens

| | Who | What they do | Route |
|---|---|---|---|
| 🧳 | **Guest** | Picks their name, types *"train 2 ghante late hai"* | `/guest` |
| 📋 | **Coordinator** | Compares old plan vs new plan, edits, approves | `/coordinator` |
| 🚗 | **Driver** | Sees the next approved pickup, taps *Start trip* | `/driver/C1` |

---

## ⚡ Try it in 60 seconds

No backend, no AWS, no keys. The frontend ships with a **sample mode** that replays recorded plans.

```bash
cd frontend
npm ci
npm run dev        # the included .env already turns on sample mode
```

Then walk the whole story:

```text
1. Guest        →  choose "Aarav Mehta"  →  send  "train 2 ghante late hai"
2. Coordinator  →  read "Why this plan?"  →  Approve plan  →  Yes, approve
3. Driver (C1)  →  see the new pickup     →  Start trip
```

<details>
<summary><b>💡 Things to poke at</b></summary>

- Tap the chip **"late ho jayega"**. It has no number, so the app asks *"How many minutes late?"* instead of guessing.
- On the Coordinator page, press **Edit proposal** and move a guest to another car or to **Book a cab**.
- Start a trip as a driver, then report another delay. **Started trips never change.**
- Open **Demo controls** to replay a delay on any train, or **Reset demo** to start over.
- Refreshing the browser tab resets sample data (it lives in memory).

</details>

> Sample mode only has recorded plans for certain delay combinations (0, 30, 60 or 120 minutes per train). Outside those, press **Reset demo**.

---

## 🔄 How it works

```mermaid
sequenceDiagram
    autonumber
    actor G as 🧳 Guest
    participant API as API + Lambda
    participant P as 🧠 Planner
    actor C as 📋 Coordinator
    participant SF as Step Functions
    actor D as 🚗 Driver

    G->>API: "train 2 ghante late hai"
    API->>API: read message → 120 min
    API->>P: guests + cars + started trips
    P-->>API: proposed plan (pending)
    API->>SF: start approval, wait for a human
    C->>API: GET /board (old plan vs new plan)
    C->>API: Approve
    API->>SF: release the wait
    SF->>API: apply plan → becomes current
    D->>API: GET /drivers/C1
    API-->>D: approved pickups only
```

**The safety rule:** a drivers' job list only changes **after** a human approves. Until then, the proposal is just a suggestion on the coordinator's screen.

---

## 🧠 The planner in one picture

The planner is plain Python (`backend/src/planner.py`) with **no AWS calls**, so it is easy to test.

**Same wedding, before and after DEMOA runs 2 hours late** (real output from the planner):

| | Before (on time) | After (DEMOA +120 min) |
|---|---|---|
| 05:00 | C1 → DEMOA guests (G01–G04) | *nobody, the train hasn't arrived* |
| 05:30 | C2 + C3 → DEMOB guests | **C1** → DEMOB guests (G05–G08) |
| 06:00 | C1 → DEMOC guests | **C2** → G09–G11, **C3** → G12 |
| 07:00 | | **C1** → DEMOA guests (G01–G04) |

Cars freed up by the delay get reused, so nobody waits and nobody is sent to a cab.

<details>
<summary><b>📐 The seven rules (click to expand)</b></summary>

Travel between venue and station is a fixed **30 minutes each way**. `ready = scheduledArrival + delayMinutes`.

1. Trips already `started` never change. Their car is free again at `pickupAt + 30 min`.
2. Take the car that is free earliest (tie: lower car id).
3. The **anchor** is the waiting guest who is ready first (tie: elder first, then id).
4. If the car can't reach the station within 20 minutes of the anchor being ready, the anchor goes to **Book a cab**.
5. Otherwise pick everyone ready within 20 minutes of the anchor. **Elders first**, up to the car's seat count.
6. Pickup time is the later of *car arrival* and *latest chosen guest ready*.
7. Repeat until nobody is waiting.

Planning always restarts from the seed car times plus started trips, never from the previous proposal. A delay is a train's **total** lateness, applied to every guest on that train.

</details>

---

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph Browser
      FE["⚛️ React + Vite + Tailwind<br/>Guest · Coordinator · Driver"]
    end
    subgraph AWS["AWS · ap-south-1"]
      GW["API Gateway"]
      L["λ Lambda handlers<br/>one file per endpoint"]
      DB[("DynamoDB<br/>one STATE item<br/>version-checked writes")]
      SF["Step Functions<br/>waits for approval"]
      EB["EventBridge<br/>every 10 min (off by default)"]
    end
    LLM["🤖 Optional model fallback<br/>Gemini or OpenAI via Strands"]
    RR["🚆 RailRadar<br/>live train delays"]

    FE <--> GW --> L <--> DB
    L --> SF --> L
    L -. only if rules can't understand .-> LLM
    EB --> L --> RR
```

**Why one DynamoDB item?** All app data is a single `STATE` item. Every write is conditional on `version` and then bumps it, so two people acting at once can't silently overwrite each other (the loser gets a `409` and the screen refreshes).

<details>
<summary><b>📁 Repo map</b></summary>

```text
frontend/                React app (pages, components, sample-mode mock API)
backend/
  template.yaml          SAM template: API, Lambdas, table, state machine
  src/planner.py         the pure-Python planner
  src/plan_validation.py checks for coordinator edits
  src/handlers/          one file per endpoint
  src/ai/                delay message reader (rules first, model second)
  tests/                 pytest suite
samples/                 example request/response JSON
PLAN.md                  full build plan and issue list
```

</details>

---

## 🗣️ Understanding delay messages

The reader is **rules first**, so it works with no API key and no network.

| Guest types | App understands |
|---|---|
| `train 2 ghante late hai` | 120 minutes |
| `aadha ghanta late` | 30 minutes |
| `late ho jayega` | ❓ asks *"How many minutes late?"*, changes nothing |

A model (Gemini or OpenAI through Strands) is called **only** when the rules can't understand a message, and it is **off by default** (`MODEL_PROVIDER=none`).

---

## 🔌 API

All responses are JSON with CORS enabled. Errors look like `{"error": "message"}`.

| Endpoint | What it does |
|---|---|
| `GET /board` | Everything the UI needs: guests, cars, current and pending plan |
| `POST /delays` | Guest reports a delay (`message` **or** `delayMinutes`) |
| `POST /demo/replay` | Same, but by train number (demo control) |
| `PUT /plans/{id}` | Coordinator edits the pending plan |
| `POST /plans/replan` | Throw away edits and plan again |
| `POST /plans/{id}/approve` | Release the approval wait |
| `GET /drivers/{id}` | A car's approved pickups |
| `POST /trips/{id}/start` | Driver starts a trip (it becomes protected) |
| `POST /demo/reset` | Restore the original seed data |
| `POST /tickets` · `POST /guests/{id}/train` | Ticket photo → train details *(placeholders, see status)* |

---

## 🛠️ Run the real backend locally

**Needs:** Python 3.12, AWS SAM CLI, Node.js 22+

```bash
# backend
cd backend
python -m pip install -r requirements-dev.txt
python -m pytest              # run the tests
sam validate --lint && sam build

# frontend, pointed at a deployed API
cd frontend
npm ci
cp .env.example .env          # set VITE_API_URL, keep VITE_USE_SAMPLES=false
npm run dev
```

| `frontend/.env` | Meaning |
|---|---|
| `VITE_USE_SAMPLES=true` | Use built-in sample data, no backend |
| `VITE_USE_SAMPLES=false` + `VITE_API_URL=https://…` | Talk to a deployed API |

## ☁️ Deploy to AWS

```bash
cd backend
sam build
sam deploy --guided --region ap-south-1
```

Review resources and costs before confirming. CI never deploys. After deploying, call `POST /demo/reset` once to create the starting data.

<details>
<summary><b>🚆 Optional: live train checks</b></summary>

A scheduled check asks RailRadar for real delays every 10 minutes. It is **disabled by default**, because the free plan allows only 500 requests a month. Demo trains (`DEMOA`…) are skipped.

```bash
aws ssm put-parameter --name /lene/railradar-key --type SecureString \
  --value '<RailRadar key>' --overwrite --region ap-south-1

sam deploy --guided --parameter-overrides DestinationStation=NDLS

aws events enable-rule  --name '<stack-name>-live-train-checks' --region ap-south-1
aws events disable-rule --name '<stack-name>-live-train-checks' --region ap-south-1   # when done
```

</details>

<details>
<summary><b>🤖 Optional: model fallback for odd messages</b></summary>

```bash
aws ssm put-parameter --name /lene/llm-key --type SecureString --value '<key>' --region ap-south-1
sam deploy --parameter-overrides ModelProvider=gemini LlmModelId=gemini-2.5-flash
```

</details>

---

## ✅ What's done and what's not

| Feature | Status |
|---|---|
| Planner with elder-first and cab fallback | ✅ |
| Guest delay messages (English / Hindi / Hinglish) | ✅ |
| Coordinator compare, edit, replan, approve | ✅ |
| Approval wait via Step Functions | ✅ |
| Driver view, start trip, started trips protected | ✅ |
| Sample mode (no backend needed) | ✅ |
| Live train checks (RailRadar) | ✅ off by default |
| Ticket photo reading | 🚧 placeholder |
| Saving a guest's train from a ticket | 🚧 placeholder |
| Driver message text | 🚧 placeholder |

## 🧪 Checks

GitHub Actions runs on every pull request and on pushes to `main`: backend tests, `sam validate --lint`, `sam build`, then the frontend `npm ci` and `npm run build`.

---

<div align="center">

**No login.** Anyone with the coordinator link can approve a plan. Keep it for the family.

*Made so one person can finally put the phone down.* 📵

</div>
