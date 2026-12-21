# Pickup screens

The React frontend has three role views: guest updates, coordinator review, and driver jobs. The landing page introduces the problem and links to each role.

Follow [the root README](../README.md#run-it-locally) for the local sample or [the setup guide](../docs/setup.md) for a connected backend.

```bash
npm run dev       # development server
npm run lint      # Oxlint
npm run build     # production bundle in dist/
npm run preview   # preview the production bundle
```

Sample mode is controlled by `VITE_USE_SAMPLES=true`. It uses in-memory state and prepared planning fixtures. Reloading the page resets it; navigate between roles within the same tab.

`src/pages/` contains the screens, `src/api.js` selects the API mode, and `src/mock-api.js` implements the local sample. Production hosting must rewrite application routes to `index.html`.
