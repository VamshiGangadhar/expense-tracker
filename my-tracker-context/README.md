# My Tracker session handoff

Read this folder when you open a new session for My Tracker. The repo-level [AGENTS.md](../AGENTS.md) points here so sessions in this checkout can discover it.

| File | Purpose |
| --- | --- |
| [STATUS.md](STATUS.md) | Latest verified phone build, live deployments, local servers, and Git state |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Frontend and backend paths, product decisions, and existing contracts |
| [RUNBOOK.md](RUNBOOK.md) | Local testing, Android packaging and USB installation, Git, and Vercel verification |

## How to continue

1. Read the status and the sections relevant to the request. Inspect source and both Git working trees before changing anything. Status is a dated checkpoint.
2. Follow the current user request. Reuse the existing Next.js UI, Express endpoints, MongoDB models, and device workflow where they fit.
3. Keep releases scoped to the user's authorization. Building an APK, updating the Pixel, publishing backend code, and deploying the website are separate actions. Honor distinctions the user makes between them. Confirm the actual result before reporting a release as live or an APK as installed.
4. Verify user flows with isolated test data when possible. Preserve existing account data, unsaved edits, and signing compatibility.
5. Update this folder when a session changes the current state or finds a durable detail. Update [STATUS.md](STATUS.md) with the date, version, commit, verification, and remaining work. Update [ARCHITECTURE.md](ARCHITECTURE.md) or [RUNBOOK.md](RUNBOOK.md) when the code or workflow changes. Keep current facts near the top and remove or label stale claims.

The frontend checkout is `/Users/vamshigangadhar/vamshi/expenses/expense-tracker`. Its separate backend checkout is `../expense-tracker-backend`. Open the same checkout in another session to use its local source and this handoff. Keep secrets and private screenshots in their existing secure locations.
