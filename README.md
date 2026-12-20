<div align="center">

# 🚗 Lene Aa Rahe Hain

### Fog-proof wedding pickups

**A train is late. The plan fixes itself. The coordinator taps Approve. Every driver knows where to go.**

[![CI](https://github.com/Luffy-nani/fog-proof-wedding-pickups/actions/workflows/ci.yml/badge.svg)](https://github.com/Luffy-nani/fog-proof-wedding-pickups/actions/workflows/ci.yml)
![AWS](https://img.shields.io/badge/AWS-Serverless-FF9900?logo=amazonaws&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![React](https://img.shields.io/badge/React-Vite-61DAFB?logo=react&logoColor=black)

**[🌐 Live app](https://fog-proof-wedding-pickups.amplify.app/)** · **[🎬 Demo video](#)** · **[📋 Build plan](PLAN.md)**

*"Lene Aa Rahe Hain" means "we're coming to pick you up".*
Built for the **AWS WeMakeDevs Winter Hacks**.

</div>

---

## The moment this is built for

It is 5 AM in wedding season. Dense fog has pushed three trains back by different amounts. One cousin holds the whole day together: three cars, twelve guests, and a phone that won't stop ringing. Every delay means calling every driver and redoing every pickup in their head, while a grandparent waits on a cold platform.

**Lene Aa Rahe Hain turns that phone-call chaos into one tap.**

## How it works

1. **A guest reports the delay in their own words.** *"train 2 ghante late hai"*
2. **The app understands it** (English, Hindi or Hinglish) and **re-plans every pickup** using clear, fixed rules.
3. **The coordinator sees the old plan beside the new one**, with the reasons for each change. They can adjust it, then **approve**.
4. **Drivers see their new job** only once it is approved.

---

## ✨ Highlights

| | |
| --- | --- |
| 🗣️ **Speaks the way families do** | Understands "aadha ghanta", "dedh ghanta", "1 ghanta 20 minute", "2-3 ghante" in Hindi, English, Hinglish, Latin and Devanagari script |
| 👵 **Elders come first** | The planner seats elders before anyone else and never leaves someone waiting more than 20 minutes without a car or a "Book a cab" flag |
| 🧠 **Decisions you can explain** | The plan comes from simple deterministic rules, so the same delay always gives the same plan, and each change comes with a plain-English reason |
| ✅ **Human stays in charge** | Nothing reaches a driver until the coordinator approves. Step Functions holds the plan until then |
| ✏️ **Coordinator can overrule** | Move a guest to another car or a cab, change a pickup time. The server checks seats, arrival times and started trips, and a later delay never overwrites the edit |
| 🔒 **Started trips are sacred** | Once a driver taps Start, that trip never changes, whatever happens next |
| 🛡️ **Safe under pressure** | Versioned writes mean two people can't overwrite each other, and an old plan can never be approved after a newer one |
| 📡 **Live train option** | A scheduled check reads the predicted delay at the wedding station from a real running train and proposes a re-plan automatically. Tested on a live train, off by default |
| ⚡ **Fully serverless** | No servers to run. Pay-per-use, deployed with one command |

---

## 👥 Who uses it

| User | What they do | Page |
| --- | --- | --- |
| **Guest** | Reports a delay by message or minutes | `/guest` |
| **Coordinator** | Compares old and new plans, edits, replans, approves | `/coordinator` |
| **Driver** | Sees the next pickup and starts the trip | `/driver/C1` (C1, C2, C3) |

### Try it in 60 seconds

1. Open the **live app**, go to **Guest**, choose *Aarav Mehta*.
2. Send **"train 2 ghante late hai"**.
3. Open **Coordinator**. See the fog report and the old vs new plan. Press **Approve plan**.
4. Open **Driver → Ravi (C1)**. The new job appears. Press **Start trip**.
5. Want to see "Book a cab"? Reset, then report **60 minutes** for DEMOA.

---

## 🏗️ Architecture

```mermaid
flowchart LR
  U["Guest / Coordinator / Driver<br/>React + Vite + Tailwind"] -->|HTTPS| AMP["AWS Amplify<br/>hosting"]
  U -->|REST| APIGW["Amazon API Gateway<br/>CORS + throttling"]
  APIGW --> LMB["AWS Lambda · Python 3.12<br/>one function per endpoint"]
  LMB <--> DDB[("Amazon DynamoDB<br/>STATE item + TOKEN items")]
  LMB -->|StartExecution / SendTaskSuccess| SFN["AWS Step Functions<br/>approval workflow"]
  SFN -->|SaveToken / ApplyPlan| LMB
  EB["Amazon EventBridge<br/>scheduled check"] --> LIVE["Lambda<br/>live train check"]
  LIVE --> SSM["SSM Parameter Store<br/>SecureString keys"]
  LIVE <--> DDB
  LMB -.-> CW["Amazon CloudWatch Logs"]
  SAM["AWS SAM / CloudFormation"] -.deploys.-> APIGW
```

### One delay, start to finish

```mermaid
sequenceDiagram
  participant G as Guest page
  participant API as API Gateway + Lambda
  participant DB as DynamoDB
  participant SF as Step Functions
  participant C as Coordinator page
  participant D as Driver page

  G->>API: POST /delays "train 2 ghante late hai"
  API->>API: Read delay = 120 min
  API->>API: Planner builds the new plan
  API->>DB: Save pendingPlan (conditional write)
  API->>SF: StartExecution(planId)
  SF->>API: SaveToken (waitForTaskToken)
  API->>DB: Save TOKEN#planId
  C->>API: GET /board (old vs new plan)
  C->>API: POST /plans/{id}/approve
  API->>DB: Is this still the pending plan?
  API->>SF: SendTaskSuccess(token)
  SF->>API: ApplyPlan
  API->>DB: pendingPlan becomes currentPlan
  D->>API: GET /drivers/C1 → new job appears
```

---

## ☁️ How and why we use AWS

Every service has one clear job, and was chosen because it fits that job better than the alternatives.

| AWS service | What it does here | Why we chose it |
| --- | --- | --- |
| **AWS Amplify** | Hosts the React app and provides the public link. Rebuilds automatically on every merge to `main`. | Git-connected hosting with no servers. Teammates push code and the live app updates. |
| **Amazon API Gateway** | The public REST API: 11 routes with CORS and throttling. | A stable HTTPS front door for the pages, with built-in rate limiting. |
| **AWS Lambda** | One Python function per endpoint, plus the approval-workflow tasks and the live train checker. | Traffic arrives in short bursts (a delay, an approval), so pay-per-use fits. The planner is plain Python and runs unchanged. |
| **Amazon DynamoDB** | Holds all app state in a single item (`STATE`) plus short-lived approval tokens. Every write is **conditional on a version number**. | Fast reads and conditional writes. Versioning stops lost updates and blocks stale approvals. Tokens expire automatically with TTL. |
| **AWS Step Functions** | The approval workflow. A Standard state machine pauses with `waitForTaskToken` until the coordinator approves, then applies the plan. One-hour timeout. | "Wait for a human" is exactly what task tokens are for. No polling, and each run is visible as a graph in the console. |
| **Amazon EventBridge** | A schedule (every 10 minutes) that triggers the live train check. Switched on when needed. | Managed scheduling with no server, and easy to turn on and off. |
| **SSM Parameter Store** | Stores API keys as encrypted SecureString values. | Keys never appear in code, GitHub or the build. Each function can read only its own parameter. |
| **AWS IAM** | One role per Lambda with only the actions it needs on this stack's resources. | Least privilege, so a bug in one function can't touch anything else. |
| **Amazon CloudWatch Logs** | Function logs for debugging. Logs hold no personal data, keys or message text. | Built in, zero setup. |
| **AWS SAM + CloudFormation** | `backend/template.yaml` defines the whole backend. `sam build` and `sam deploy` create everything in `ap-south-1` (Mumbai). | Infrastructure as code: one file, repeatable deploys, and `sam delete` cleans up completely. |

**Open source used:** AWS SAM CLI for build and deploy, and Strands Agents as an optional model path for messages the rules can't read.

### Design decisions we're proud of

- **Rules decide, language is just the doorway.** Pickups affect real people in the cold, so planning is deterministic and testable. The language layer only turns a message into minutes, and anything it produces is validated before use.
- **One item, one version.** Keeping state in a single versioned DynamoDB item makes every change atomic and easy to reason about.
- **Approval is a workflow, not a flag.** Using Step Functions makes "a human approved this exact plan" a first-class, auditable step.
- **Secrets stay out of the code.** Keys live in Parameter Store, and each function is allowed to read only its own.

---

## 🧮 The planner

Travel between the venue and the station is 30 minutes each way. A guest is *ready* at `scheduled arrival + delay`.

1. Trips already **started** never change. Their car is free 30 minutes after pickup.
2. The car that is free **earliest** goes first.
3. The **anchor** is the earliest-ready waiting guest (elders win ties).
4. If the car can't reach the anchor within 20 minutes of ready, the anchor is flagged **"Book a cab"**.
5. Otherwise the car takes guests ready within 20 minutes of the anchor, **elders first**, up to its seats.
6. Pickup is the later of the car arriving and the last chosen guest being ready.
7. Repeat until nobody is waiting.

Planning always starts from the original car times plus started trips, never from the previous proposal. A delay is a train's **total** lateness, so sending the same delay twice gives the same plan.

### Example: train DEMOA is 2 hours late

| Time | Before | After the delay |
| --- | --- | --- |
| 05:00 | C1 collects DEMOA | nobody |
| 05:30 | C2 and C3 collect DEMOB | C1 collects DEMOB |
| 06:00 | C1 collects DEMOC | C2 and C3 collect DEMOC |
| 07:00 | nobody | C1 collects DEMOA |

Nobody needs a cab. At 60 minutes late, two guests (G11 and G12) are flagged for a cab instead.

### Coordinator editing

The coordinator can move guests between cars or to a cab and change pickup times. The server **rejects** impossible edits (too many people in a car, a guest listed twice, pickup before arrival, changing a started trip) and **warns** about long waits. If a new delay arrives after an edit, the edit is kept and a "Delays changed, replan?" prompt appears, so the coordinator's work is never silently lost.

---

## 💬 Delay messages

| Message | Understood as |
| --- | --- |
| `train 2 ghante late hai` | 120 min |
| `aadha ghanta late` | 30 min |
| `dedh ghanta` | 90 min |
| `1 ghanta 20 minute` | 80 min |
| `2-3 ghante` | 180 min (uses the upper value, and says so) |
| `late ho jayega` | Asks "Kitne minute late?" and changes nothing |

An optional model fallback (via Strands Agents) can read stranger phrasings. Its answer is only accepted if it is a whole number from 0 to 1440.

---

## 🔌 API

All responses are JSON with CORS. Errors look like `{"error": "message"}`. Examples for every endpoint are in [`samples/`](samples/).

| Endpoint | Purpose |
| --- | --- |
| `GET /board` | Full state: guests, cars, current and pending plan |
| `POST /delays` | Report a delay by `message` or `delayMinutes` |
| `POST /demo/replay` | Same, by train number |
| `PUT /plans/{id}` | Edit the pending plan |
| `POST /plans/replan` | Discard edits and plan again |
| `POST /plans/{id}/approve` | Approve (409 if the plan is old) |
| `GET /drivers/{id}` | A car's jobs, sorted by pickup time |
| `POST /trips/{id}/start` | Lock a trip |
| `POST /demo/reset` | Restore the sample wedding |
| `POST /tickets` | Ticket reading (in progress) |
| `POST /guests/{id}/train` | Save a guest's train number and date |

---

## 🧰 Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS, React Router |
| Hosting | AWS Amplify |
| Backend | Python 3.12 on AWS Lambda, API Gateway |
| Data and workflow | DynamoDB, Step Functions, EventBridge |
| Secrets and ops | SSM Parameter Store, IAM, CloudWatch |
| Deploy | AWS SAM CLI, region `ap-south-1` |
| Quality | pytest, moto, GitHub Actions CI, Copilot code review |
| Live trains (optional) | RailRadar API |

---

## 🚀 Getting started

### Frontend only (no AWS needed)

```bash
cd frontend
npm ci
npm run dev
```

Runs on built-in sample data when `VITE_USE_SAMPLES=true`.

### With the deployed backend

```bash
cd frontend
npm ci
cp .env.example .env      # set VITE_API_URL (ends in /Prod, no trailing slash)
npm run dev
```

### Backend locally

```bash
cd backend
python -m pip install -r requirements-dev.txt
sam build && sam local start-api      # http://127.0.0.1:3000
```

### Deploy to AWS

```bash
cd backend
sam build
sam deploy --guided --region ap-south-1
```

`DestinationStation` (the wedding station code, for example `SC`) has no default, so enter it when prompted, or pass `--parameter-overrides DestinationStation=SC` on later deploys. Then call `POST /demo/reset` once.

The frontend deploys from Amplify: app root `frontend`, build `npm run build`, output `dist`, and the environment variable `VITE_API_URL`.

To remove everything afterwards: `sam delete`, and delete the Amplify app.

### Optional: live train checks

Read predicted delays at the wedding station and re-plan automatically. Save a guest's real train with `POST /guests/{id}/train`, then the checker fetches its delay. Tested on 20 December 2026 with Telangana Express (12723): it read a predicted delay of 69 minutes and proposed a new plan. The demo itself uses typed delays and the replay button so it never depends on a train being late.

```bash
aws ssm put-parameter --name /lene/railradar-key --type SecureString --value '<key>' --region ap-south-1
aws events enable-rule  --name '<stack-name>-live-train-checks' --region ap-south-1
aws events disable-rule --name '<stack-name>-live-train-checks' --region ap-south-1
```

The checker skips `DEMO` trains. If a lookup fails, it changes nothing and records a warning on the board.

### Optional: model fallback

```bash
sam deploy --parameter-overrides ModelProvider=gemini LlmModelId=<model-id>
```

The key is read from SSM at `/lene/llm-key`.

---

## ✅ Testing

```bash
cd backend && python -m pytest && sam validate --lint && sam build
cd frontend && npm ci && npm run build
```

GitHub Actions runs the same checks on every pull request and push to `main`. No deployment and no AWS secrets are in CI.

### Verified on the deployed API

| Scenario | Result |
| --- | --- |
| Reset gives 12 guests, 3 cars and the on-time plan | ✅ |
| DEMOA 120 min late: new plan, no cabs, DEMOA collected at 07:00 | ✅ |
| Same delay sent twice stays 120, not 240 | ✅ |
| DEMOA 60 min late: exactly G11 and G12 flagged for a cab | ✅ |
| "2 ghante", "aadha ghanta", "1 ghanta 20 minute" read correctly | ✅ |
| Vague message asks a question and changes nothing | ✅ |
| Unknown guest returns 404, 1441 minutes returns 400 | ✅ |
| Current plan unchanged until approval | ✅ |
| Driver page updates after approval | ✅ |
| Approving an old plan returns 409 | ✅ |
| A started trip stays unchanged after a later delay | ✅ |
| Valid coordinator edit is applied on approval | ✅ |
| Invalid edit (seat overflow, pickup before arrival) returns 400 | ✅ |
| Delay after an edit keeps the edit and prompts a replan | ✅ |
| Save a real train on a guest, bad train number returns 400 | ✅ |
| Live check on a real running train proposes a new plan | ✅ |

---

## 📁 Project structure

```
frontend/    React app with a built-in sample mode
backend/     SAM template, Lambda handlers, planner, tests
samples/     Example request and response JSON for every endpoint
PLAN.md      Build plan and spec
```

## 🗺️ What's next

- Sign-in with Amazon Cognito and Cedar permission rules, so only the coordinator can approve
- Ticket photo reading with Amazon Textract, to fill in train details automatically
- Hindi driver messages, with Amazon Polly voice
- Real road travel times instead of a fixed 30 minutes
- More weddings, more stations

## 🤖 AI tools used

- **GitHub Copilot** (coding agent and code review) wrote much of the code from issue prompts. Everything was reviewed, tested live and deployed by the team.
- **Claude (Anthropic)** helped with planning, issue prompts, debugging and documentation.

## 👥 Team

Built by **Venkat** and **Dharmi**.
