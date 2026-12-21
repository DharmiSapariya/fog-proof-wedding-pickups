# Setup and deployment

For a frontend-only demo, use the [README quickstart](../README.md#run-it-locally).

## Connect the frontend to an API

In `frontend/.env`, set:

```dotenv
VITE_USE_SAMPLES=false
VITE_API_URL=https://YOUR_API_HOST/Prod
```

Use the deployed API base URL and restart Vite after changing environment variables. For hosting, use `frontend` as the app root, `npm run build` as the build command, and `dist` as the output directory. Nested routes must serve `index.html`.

## Deploy the backend

Use Python 3.12, AWS credentials for the intended account, and the AWS SAM CLI.

```bash
cd backend
python -m pip install -r requirements-dev.txt
sam build
sam deploy --guided --region ap-south-1
```

Provide `DestinationStation`, the destination station code, when prompted. On a fresh demo deployment, `POST /demo/reset` initializes the sample wedding. That endpoint replaces demo state; do not use it to initialize an existing wedding you need to keep.

`sam local start-api` can run handlers locally, but AWS-dependent handlers still need their configured resources and credentials. It is not a complete offline backend.

## Optional integrations

Live train checks use a RailRadar key stored as an SSM SecureString at `/lene/railradar-key`. Configure guest train details and the destination station before enabling the stack's live-train-check schedule. Disable it when finished. Failed lookups should leave the existing plan unchanged and report a warning.

The optional language-model fallback is configured through the SAM `ModelProvider` and `LlmModelId` parameters. The model key is read from `/lene/llm-key`. Consult [`template.yaml`](../backend/template.yaml) for the available settings.

## Checks

From the repository root:

```bash
(cd backend && python -m pytest)
(cd backend && sam validate --lint && sam build)
(cd frontend && npm ci && npm run lint && npm run build)
```

The GitHub Actions workflow runs backend tests, SAM validation/build, and the frontend build. These are instructions to reproduce the checks, not a claim of a fresh deployment audit.

## Cleanup

Use `sam delete` for the backend stack when it is no longer needed. Manage the Amplify app separately. Check for any external resources you created outside the stack.
