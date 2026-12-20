# Run Lene Aa Rahe Hain

Use Node.js 22.12 or newer. From the frontend folder run:

    npm ci
    npm run dev

The included .env enables the local sample. Start at /, choose Guest, select Aarav Mehta and send “train 2 ghante late hai”. Open Coordinator using the role navigation, review the proposal, approve it and confirm. Open Driver to see the approved pickups and start a trip. Keep the same browser tab for this in-memory demo. Refreshing the entire page resets sample state.

For the live service set VITE_USE_SAMPLES=false and VITE_API_URL to the API base URL, then rebuild. Live ticket reading, train updates and approval depend on the configured backend services. Production hosts must rewrite nested frontend routes to index.html.

Run npm run lint and npm run build to validate. Run npm run preview to serve the production build.
