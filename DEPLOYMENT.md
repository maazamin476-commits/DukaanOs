# Deployment

The app needs its Express server for authenticated `/api` actions, so a static
host such as GitHub Pages is not sufficient. `render.yaml` configures the
frontend and API to run together as a Render web service.

## Deploy to Render

1. Start from the [Render deploy link](https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2Fmaazamin476-commits%2FDukaanOs),
   connect your GitHub account, and create the `dukaanos` web service from
   `render.yaml`.
2. Set `GEMINI_API_KEY` in the service environment if the AI assistant should
   be enabled. The rest of the app can run without it.
3. After the first deploy, add the service's `onrender.com` hostname to
   **Firebase Console → Authentication → Settings → Authorized domains**.
   Also confirm the desired sign-in providers are enabled in Firebase.

Render builds the Vite frontend and starts the Express API in production.
`/api/health` is the service health check. The app uses the Firebase project
configuration already present in the repository; Firebase credentials and
Gemini API keys must not be committed to source control.

GitHub Pages remains configured for the static frontend only; use the Render
service URL for the complete app.
