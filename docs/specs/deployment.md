# Deployment

Part of [the spec](../spec.md). The settings, and what happens when the app starts, are in [setup.md](setup.md).

## Requirements

- **R49** Accountable runs on Render's free plan as one web service at its onrender.com address: FastAPI serves the built frontend and the API. `render.yaml` describes it. The Supabase settings are entered in Render, not written in the file.
- **R50** Database migrations run when the app starts.
- **R51** The built app runs on your own computer the way Render runs it, signed in against Supabase.

## The service

- Render builds it with `npm install` and `npm run build`, then starts FastAPI on the port Render gives it.
- A browser opening an address outside `/api` that isn't a built file gets the app, so a record's address can be opened or reloaded. Any other request for something that isn't a built file is a 404, and so is an unknown `/api` address. Nothing else from the repo is served. With nothing built, only the API is served.
- Besides `localhost` and `127.0.0.1`, the app answers only to its onrender.com name, which Render gives it in `RENDER_EXTERNAL_HOSTNAME`.
- Render serves it over HTTPS and checks at `/` that it is up.
- There are no API documentation pages and no `/openapi.json`.
- The publishable key and the project's address are built into the frontend, so changing either needs a new deploy.
- The service is in the region nearest the Supabase project's, since every request waits on the database.

## Keeping the data private

- On Postgres every table, the migration tool's own included, has row level security on and no policies. Supabase's Data API, which the publishable key can reach, then reads and writes nothing, whatever the project's defaults are. The app connects as the tables' owner, which row level security doesn't restrict.

## Known limitations

- **Database connections are few.** Render and your own `npm run dev` share the Supabase session pooler's, and each holds up to 5.
- **The free server sleeps.** After 15 minutes without a visit, the next one waits about a minute while Render wakes it. R6 doesn't cover that wait.
- **A free Supabase project pauses** after a week of little use. Nobody can sign in until it is restored from Supabase's dashboard.
