Patch: On-demand DB connection + increased timeouts

Summary:
- Added `utils/dbConnector.js` with `ensureConnected()` to safely connect to MongoDB on-demand and deduplicate concurrent connection attempts.
- Updated `server.js` to call `ensureConnected()` on startup with improved logging.
- Added middleware in `app.js` (`app.use('/api', ...)`) that awaits a DB connection before handling API requests and returns 503 when DB is unavailable.
- Added optional environment variables to `.env.example` to tune MongoDB timeouts.

Why:
- Previous errors like "users.findOne() buffering timed out after 10000ms" are caused when requests arrive before Mongoose has an active connection or when the driver times out too quickly during transient networking delays. The on-demand connect plus higher timeouts reduce these race conditions and make failures visible.

How to apply as PR:
- Create a branch, commit the changed files in `Backend v10/` (utils/dbConnector.js, server.js, app.js, .env.example, and this PATCH_NOTES file).
- Run tests and deploy. The change is additive and safe but will slightly delay the first API request in cold instances if the DB is not yet connected.

Suggested follow-ups:
- Add a short integration test to call an API endpoint with no DB then verify the middleware triggers `503` and that subsequent calls succeed when DB connects.
- Consider a health check that fails when DB unavailable (depending on your deployment check strategy).
