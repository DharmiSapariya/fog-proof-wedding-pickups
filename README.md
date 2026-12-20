# fog-proof-wedding-pickups

A hackathon starter for coordinating wedding guest pickups when fog delays trains. This repository contains API and interface stubs only; planning, approval, messaging, AI, and persistence workflows are not implemented.

## Prerequisites

- Python 3.12
- AWS SAM CLI
- Node.js 22+
- npm

## Run locally

Start the backend API locally:

```bash
cd backend
python -m pip install -r requirements-dev.txt
sam build
sam local start-api
```

The local API listens on `http://127.0.0.1:3000`. Endpoints return the sample stub responses in `samples/`.

Start the frontend in another terminal:

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

Set `VITE_API_URL` in `frontend/.env` to the API base URL when connecting a deployed API. Set `VITE_USE_SAMPLES=true` to run the frontend against built-in sample data with no backend.

## Validate and build

```bash
cd backend
python -m pip install -r requirements-dev.txt
python -m pytest
sam validate --lint
sam build
```

```bash
cd frontend
npm ci
npm run build
```

GitHub Actions runs these checks for pull requests and pushes to `main`. CI uses read-only repository permissions and does not deploy.

## Delay messages

`POST /delays` accepts either a numeric `delayMinutes` or a `message`. The
message parser handles English, Hindi, and Hinglish locally; unclear messages
ask for the delay in minutes without changing pickup state. Model fallback is
disabled by default (`MODEL_PROVIDER=none`), so the rules-only path works
without an API key.

To enable Strands model fallback, set the Lambda environment variables
`MODEL_PROVIDER` to `gemini` or `openai` and `LLM_MODEL_ID` to a model supported
by that provider. These are set through the SAM parameters `ModelProvider` and
`LlmModelId`. Store the provider API key as a SecureString SSM parameter named
`/lene/llm-key`; the Delays function has permission to read only that parameter.
The model is called only when local rules cannot understand a message.

Run the focused tests and build with:

```bash
cd backend
python -m pytest tests/test_delay_reader.py tests/test_delays.py
sam validate --lint
sam build
```

To deploy with the default rules-only behavior, keep `ModelProvider=none`.
Model fallback can be enabled on deployment with, for example,
`--parameter-overrides ModelProvider=gemini LlmModelId=gemini-2.5-flash`.

## Live train checks

The scheduled RailRadar check is disabled by default and checks each distinct,
non-demo train every 10 minutes when enabled. The free plan has 500 requests per
month, so leave the schedule disabled except when actively testing. Deploy with
the wedding station code, for example `DestinationStation=NDLS`. Store the
RailRadar API key as a SecureString at `/lene/railradar-key`; the scheduled
function reads it from SSM and does not log the key or API response:

```bash
aws ssm put-parameter \
  --name /lene/railradar-key \
  --type SecureString \
  --value '<RailRadar key>' \
  --overwrite \
  --region ap-south-1

cd backend
sam build
sam deploy --guided --parameter-overrides DestinationStation=NDLS
```

To test without enabling recurring requests, use the DynamoDB console to change
one guest's `trainNumber` in the `STATE` item's `guests` list to a real running
train and set that guest's `delayMinutes` to `0`. Find the Lambda's deployed
name, then invoke it once manually:

```bash
FUNCTION_NAME=$(aws cloudformation describe-stack-resources \
  --stack-name '<stack-name>' \
  --logical-resource-id LiveTrainCheckFunction \
  --query 'StackResources[0].PhysicalResourceId' \
  --output text \
  --region ap-south-1)
aws lambda invoke \
  --function-name "$FUNCTION_NAME" \
  --cli-binary-format raw-in-base64-out \
  --payload '{}' \
  /tmp/live-train-check.json \
  --region ap-south-1
```

Inspect `GET /board` for the guest's updated `delayMinutes` and compare it with
RailRadar's destination station arrival delay. To force an API error, temporarily
use a non-existent train number for that guest, invoke the Lambda again, and
confirm the delay remains unchanged while `warnings` gains an entry. A mocked
API/SSM test suite is available with
`python -m pytest tests/test_live_train_checks.py` from `backend/`.

The EventBridge rule is named `<stack-name>-live-train-checks`. Find its current
state with:

```bash
aws events list-rules \
  --name-prefix '<stack-name>-live-train-checks' \
  --region ap-south-1
```

Enable the rule only when you want scheduled checks, and disable it again after
testing to limit RailRadar requests:

```bash
aws events enable-rule --name '<stack-name>-live-train-checks' --region ap-south-1
aws events disable-rule --name '<stack-name>-live-train-checks' --region ap-south-1
```

## Deploy to AWS

Create or select an AWS account and configure credentials locally. Deploy the SAM stack in Mumbai (`ap-south-1`):

```bash
cd backend
sam build
sam deploy --guided --region ap-south-1
```

Review the resources and costs before confirming deployment. No AWS credentials or deployment steps are configured in CI.
