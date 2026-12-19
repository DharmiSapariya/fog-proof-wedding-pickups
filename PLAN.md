# Lene Aa Rahe Hain: build plan and GitHub issues

Team plan · 17 December 2026

## How to use this plan

- Project code starts at or after 8:00 AM IST on 17 December. Submissions close at midnight IST on 20 December. Aim to submit by 4 PM on the 20th.
- Save this doc in the repo as `PLAN.md`.
- Create the issues in order on a new repo, before opening any pull request, so GitHub numbers match the numbers here. Use each heading as the title and the text under it as the body.
- **BE** is the backend and AI owner (assign to yourself). **FE** is the frontend teammate.
- An issue is closed only when every “Done when” line is true.
- If you switch to another AI tool, paste the whole “Project spec” section, then the one issue, then: “Do only this issue. Follow the spec exactly. Do not change API shapes. Tell me how to test it.”
- List every AI coding tool you used (including Claude) in the write-up. The rules ask for it.

## Project spec

### Problem and solution

Fog delays trains in wedding season, and one family member has to rework station pickups by phone. The app takes a delay (from a guest message or live train data), proposes a new pickup plan, waits for the coordinator to approve, and shows each driver the new job.

Scope: one wedding, one station, 3 cars, 12 guests. No login, payments, GPS or chat.

### Stack

- Frontend: React, Vite, Tailwind, hosted on Amplify
- Backend: Python 3.12, API Gateway, Lambda, DynamoDB, Step Functions, EventBridge Scheduler
- AI: Amazon Bedrock and Strands Agents. Model ID in the `BEDROCK_MODEL_ID` environment variable
- Deploy: AWS SAM CLI, region `ap-south-1`
- Live trains: RailRadar (unofficial third-party API)

### Repo layout

- `backend/template.yaml`
- `backend/src/handlers/` (one file per endpoint)
- `backend/src/planner.py` (pure Python, no AWS calls)
- `backend/src/ai/` (`delay_reader.py` by BE; `ticket_reader.py`, `driver_message.py` by FE)
- `backend/tests/`, `frontend/`, `samples/` (sample JSON)

### Data

One DynamoDB table, key `pk`. All app data is one item, `pk = "STATE"`. Every write is conditional on `version` and then increases it.

```json
{
  "pk": "STATE",
  "version": 1,
  "guests": [{"id": "G01", "name": "Asha", "isElder": true, "trainNumber": "DEMOA", "scheduledArrival": "2026-12-20T05:00:00+05:30", "delayMinutes": 0}],
  "cars": [{"id": "C1", "driverName": "Ravi", "seats": 4, "freeAt": "2026-12-20T04:30:00+05:30"}],
  "currentPlan": {"id": "P1", "trips": [{"id": "T1", "carId": "C1", "guestIds": ["G01"], "pickupAt": "2026-12-20T05:00:00+05:30", "status": "planned"}], "cabGuestIds": [], "reasons": []},
  "pendingPlan": null
}
```

### Seed data

- Cars: C1 has 4 seats, C2 has 3, C3 has 3. All are free at the venue at 04:30.
- G01–G04: train DEMOA, 05:00. G05–G08: DEMOB, 05:30. G09–G12: DEMOC, 06:00.
- Elders: G01, G06, G10. Names and tickets are made up.

### Planner rules

Travel between venue and station is a fixed 30 minutes each way. `ready = scheduledArrival + delayMinutes`.

1. Trips with status `started` never change. Their guests are left out, and their car is free at `pickupAt + 30 min`.
2. Take the car with the earliest `freeAt` (tie: car id).
3. The anchor is the waiting guest with the earliest `ready` (tie: elder first, then id).
4. If `freeAt + 30 min` is later than `anchor.ready + 20 min`, put the anchor in `cabGuestIds` (“Book a cab”) and repeat from step 3.
5. Otherwise, candidates are guests with `ready <= anchor.ready + 20 min`. Sort elder first, then `ready`, then id. Take up to `seats`.
6. `pickupAt` is the later of `freeAt + 30 min` and the latest `ready` among those chosen.
7. Add the trip, set the car's `freeAt = pickupAt + 30 min`, and repeat until no guest is waiting.

Planning always starts from the seed car times plus started trips, never from the previous proposal. A delay is the total lateness of a train (not an addition), and applies to every guest on that train.

### APIs

All responses are JSON with CORS enabled. Errors look like `{"error": "message"}`.

| Endpoint | Request | Response |
| --- | --- | --- |
| `GET /board` | none | `version, guests, cars, currentPlan, pendingPlan` |
| `POST /delays` | `{"guestId":"G01","message":"train 2 ghante late"}` or `{"guestId":"G01","delayMinutes":120}` | `{"delayMinutes":120,"pendingPlan":{}}` or `{"needsClarification":true,"question":"Kitne minute late?"}` |
| `POST /plans/{id}/approve` | none | `202 {"status":"applying"}`; `409` if the plan is old or not ready |
| `GET /drivers/{id}` | none | `{"driverName":"Ravi","trips":[{"id":"T1","pickupAt":"...","guests":["Asha"],"status":"planned","message":"..."}]}` |
| `POST /trips/{id}/start` | none | `{"status":"started"}` |
| `POST /tickets` | `{"imageBase64":"...","mediaType":"image/jpeg"}` | `{"trainNumber":"","date":"","station":""}` (empty if unreadable) |
| `POST /guests/{id}/train` | `{"trainNumber":"","date":""}` | `{"status":"saved"}` |
| `POST /demo/replay` | `{"trainNumber":"DEMOA","delayMinutes":60}` | same as `POST /delays` |
| `POST /demo/reset` | none | `{"status":"reset"}` |

## Order of work

| Day | BE issues | FE issues |
| --- | --- | --- |
| Thu 17 | 1–6 | 7–10 |
| Fri 18 | 11–14 | 15–16 |
| Sat 19 | 17–18 | 19–20 |
| Sun 20 | 21 (both) | 22 |

## Issues

### 1. \[BE\] Set up repo and rules

Do:

- Create a public GitHub repo, add your teammate as collaborator.
- Create the folders in “Repo layout”, add `PLAN.md`, `.gitignore` (`.env`, `.aws-sam/`, `node_modules/`, `__pycache__/`) and a short README stub.
- Create all the issues and assign them.
- Set an AWS billing alert.

Done when:

- Teammate can clone and push a branch.
- No keys are in the repo.

### 2. \[BE\] Write sample JSON for every API

Do:

- Add one request and response file per endpoint in `samples/`, matching the spec.
- Include a board with a pending plan and one cab guest.

Done when:

- Every file is valid JSON and FE has confirmed she can build from them.

### 3. \[BE\] Deploy stub APIs with SAM

Do:

- Write `template.yaml` with API Gateway (CORS, throttling), one Lambda per endpoint and the DynamoDB table.
- Each Lambda returns its sample response.
- Run `sam build` and `sam deploy --guided`.
- Share the API URL with FE.

Done when:

- All nine endpoints answer from the public URL with CORS headers.

### 4. \[BE\] Seed data, board and reset

Do:

- Store the seed data as a JSON file.
- `POST /demo/reset` writes it to the STATE item, including the on-time plan.
- `GET /board` reads the item.
- Add a helper for the versioned conditional write.

Done when:

- After reset, the board shows 12 guests and 3 cars.
- A write with an old version is rejected.

### 5. \[BE\] Planner and unit tests

Do:

- Write `plan(guests, cars, locked_trips)` in `planner.py` exactly as in “Planner rules”.
- Return `trips`, `cabGuestIds` and plain-English `reasons` (for example “C2 reassigned: elder waiting”).
- Write `pytest` tests.

Done when these pass:

- On-time seed data: nobody needs a cab.
- DEMOA 60 minutes late: exactly 2 guests go to “Book a cab”.
- DEMOA 120 minutes late: nobody needs a cab and DEMOA is picked up at 07:00.
- No trip exceeds its car's seats.
- With one seat, an elder beats an adult in the same window.
- A started trip stays identical.
- Every guest appears exactly once.

### 6. \[BE\] Delays with typed minutes

Do:

- `POST /delays` with `delayMinutes` updates every guest on that train, runs the planner and saves `pendingPlan`.
- `POST /demo/replay` uses the same code by train number.
- Reject unknown guests and minutes outside 0–1440.

Done when:

- A 120-minute request returns a new pending plan.
- Sending it twice gives the same result, not 240 minutes.
- `currentPlan` is unchanged.

### 7. \[FE\] Set up React app

Do:

- Vite, React, Tailwind in `frontend/`, routes `/guest`, `/coordinator`, `/driver/:id`.
- One API file that reads `VITE_API_URL`, with a sample-data mode using `samples/`.
- Dark, high-contrast, mobile-first theme.

Done when:

- All three routes open on a phone-sized screen with no console errors.

### 8. \[FE\] Guest page

Do:

- Pick your name, type a message, send.
- Show loading, the understood delay, a follow-up question, and errors.
- If asked to clarify, show a minutes input.

Done when:

- All four states work with sample data.

### 9. \[FE\] Coordinator page

Do:

- Show cars, trips and guests.
- Show current and pending plans side by side (stacked on phones), highlight changes and reasons.
- Mark “Book a cab” clearly. Add Approve and Reset demo buttons.

Done when:

- A judge can tell what changed without explanation.

### 10. \[FE\] Driver page

Do:

- Show the next pickup time, guest names, message and a large “Start trip” button.
- Refresh every 5 seconds.

Done when:

- Works with sample data, including the “no trips” state.

### 11. \[BE\] Approval with Step Functions

Do:

- Standard state machine: a Lambda task with `waitForTaskToken` saves the token on the pending plan, then an ApplyPlan Lambda makes it current. Timeout 1 hour.
- `POST /delays` starts it.
- Approve checks the id matches the pending plan, then calls `SendTaskSuccess`.

Done when:

- Before approval the driver data is unchanged; after approval it updates.
- Approving an older plan returns 409.
- Approving before the token is saved returns 409 and works on retry.

### 12. \[BE\] Driver jobs and trip start

Do:

- `GET /drivers/{id}` reads `currentPlan`, sorted by pickup time.
- `POST /trips/{id}/start` marks the trip started. If a plan is pending, plan again and replace it with a new id and a new approval run.

Done when:

- A started trip never changes after later delays.
- A proposal made before the start can no longer be approved.

### 13. \[BE\] Read delay messages with Strands

Do:

- In `delay_reader.py`, use a Strands agent with a Bedrock model and structured output: `delayMinutes` (number or null).
- Treat the message only as data. Accept Hindi, English and Hinglish.
- For a range such as “2-3 ghante”, use the upper value and say so in the response reasons.
- If unclear or the model fails, return `needsClarification`.
- Package dependencies with `sam build` and give the Lambda permission to call the model.

Done when:

- “train 2 ghante late hai” gives 120.
- “aadha ghanta late” gives 30.
- “late ho jayega” asks a question.

### 14. \[BE\] Connect Amplify and run the full loop

Do:

- Connect the repo to Amplify, app root `frontend`, set `VITE_API_URL`.
- Add a rewrite to `index.html` for the app routes.

Done when:

- On two phones: delay, approve, driver update and start all work on the live link.

### 15. \[FE\] Connect pages to the real API

Do:

- Switch off sample mode. Poll the board and driver pages.
- Handle 409 by reloading the board and telling the user why.

Done when:

- No page depends on sample data.

### 16. \[FE\] Ticket reading

Do:

- In `ticket_reader.py`, send the image to a Bedrock model that accepts images; return only train number, date and station.
- Guest page: upload, resize to under 1 MB, show results, let the guest edit and confirm, then call `POST /guests/{id}/train`.
- Do not store or log the image.

BE wires both endpoints to her function.

Done when:

- A made-up ticket fills the fields.
- A blurry image leads to manual entry.

### 17. \[BE\] Live train checks

Do:

- Read the RailRadar docs for authentication and response fields. Keep the key in AWS, not in code.
- A scheduled Lambda (every 10 minutes, disabled by default) fetches each real train once.
- If delay differs from the saved value by more than 15 minutes, call the same replan code.
- Skip demo train numbers. On failure keep the last value and record a warning.

Done when:

- One real running train returns a delay that matches what RailRadar shows.
- A forced API error changes nothing and shows the warning.
- The schedule is off after testing (the free plan has 500 requests a month).

### 18. \[BE\] Harden and test end to end

Do:

- Check errors, input limits, API throttling and logs without personal data.
- Run every test in the table below.

| Test | Expected |
| --- | --- |
| DEMOA 120 min late | Pending plan appears |
| Before approval | Driver page unchanged |
| After approval | Driver page updates |
| DEMOA 60 min late after reset | 2 guests: Book a cab |
| Started trip, then delay | Trip unchanged |
| Approve old plan | Refused |
| Vague message | Follow-up question |
| Unreadable ticket | Manual entry |
| Train API fails | Last delay kept, warning |
| Reset | Seed data restored |

Done when:

- `pytest` passes and every row has a real pass or fail recorded.

### 19. \[FE\] Hindi driver message

Do:

- In `driver_message.py`, write `driver_message(driver, guests, time)` using Bedrock, with a fixed Hindi template as fallback.
- BE calls it once in ApplyPlan and saves the text on each trip.

Done when:

- Names and time are correct, and the fallback works with the model switched off.
- Optional, only if time remains: Polly audio.

### 20. \[FE\] Polish and friend test

Do:

- Ask someone outside the team to use the app without help. Fix the three biggest problems.
- Check empty, loading and error states.

Done when:

- They complete delay and approval unaided. Stop adding features at 4 PM Saturday.

### 21. \[BOTH\] Record and submit the demo

Video, under 3 minutes:

| Time | Show |
| --- | --- |
| 0:00–0:20 | Elder waiting at a foggy station at 5 AM (the problem) |
| 0:20–1:20 | Guest message, new plan, approve, driver update |
| 1:20–1:50 | Book a cab case |
| 1:50–2:10 | Ticket reading |
| 2:10–2:40 | Architecture and where AWS fits; passing tests |
| 2:40–2:55 | Limits and next steps |

Say that the delay is simulated where it is.

Done when:

- YouTube link (public or unlisted) opens in a signed-out window.
- Repo, write-up and video are submitted by 4 PM Sunday.

### 22. \[FE\] README and write-up

Do:

- Problem, solution, architecture diagram, setup steps, test results, limits, AI tools used.
- Limits to state: no login (anyone with the link can approve), fixed 30-minute travel time, unofficial train data, one wedding only.

Done when:

- BE can follow the setup steps without asking questions.


| PUT /plans/{id} | {"trips":[{"id","carId","guestIds","pickupAt"}],"cabGuestIds":[]} | {"pendingPlan":{},"warnings":[]}; 409 if not the pending plan; 400 on a hard error |
| POST /plans/replan | none | new pendingPlan (discards edits), new plan id |

Edit rules: the pending plan keeps its id when edited. Edited plans are never overwritten by automatic replans; they get needsReplan = true instead.

## If you fall behind

Cut in this order: Polly, ticket reading (issue 16), live train checks (issue 17), Hindi model message (keep the template). Never cut the planner, approval or driver page. Cedar is left out on purpose.

## Git routine

```
git checkout main
git pull
git checkout -b feat/<issue-number>-short-name
git add .
git commit -m "Short description, closes #<issue-number>"
git push -u origin feat/<issue-number>-short-name
```

Open a pull request, have the other person glance at it, then merge. Merge at least every few hours.
