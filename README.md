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

Set `VITE_API_URL` in `frontend/.env` to the API base URL when connecting a deployed API. The frontend routes are placeholders and do not yet make API calls.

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

## Deploy to AWS

Create or select an AWS account and configure credentials locally. Deploy the SAM stack in Mumbai (`ap-south-1`):

```bash
cd backend
sam build
sam deploy --guided --region ap-south-1
```

Review the resources and costs before confirming deployment. No AWS credentials or deployment steps are configured in CI.
