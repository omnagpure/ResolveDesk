# ResolveDesk

[![ResolveDesk checks](https://github.com/omnagpure/ResolveDesk/actions/workflows/checks.yml/badge.svg)](https://github.com/omnagpure/ResolveDesk/actions/workflows/checks.yml)

When incidents arrive through chat, it's easy to lose track of ownership and progress. ResolveDesk keeps the incident description, priority, assignee and status together in a searchable queue.

**Single-user demo.** There is no sign-in or access control. Run it locally with synthetic data. It is not production-ready.

## Demo

[Download dashboard, empty queue and ticket detail screenshots](https://github.com/omnagpure/ResolveDesk/actions/runs/50741444961/artifacts/17413005055) from the [verified Chrome run](https://github.com/omnagpure/ResolveDesk/actions/runs/50741444961). The screenshots include desktop and 320px and 390px mobile layouts. GitHub requires sign-in for artifacts. After expiry, open the latest successful checks run or regenerate them with the browser test below.

1. Select **New ticket**. Use **VPN drops** and **Remote staff disconnect every ten minutes**. Set priority to High and save.
2. Search for **remote**, then filter by High and Open. Counts above the queue always cover all incidents.
3. Open the row, choose **Edit ticket**, assign an owner and change status to In Progress. The Open filter now hides it. Clear filters and refresh to verify persistence.
4. Reopen the ticket to mark it Resolved. Try Delete and Cancel before confirming deletion.

## Quick start

Use Node.js 24 LTS or 26, npm, and MongoDB Community Server 8.x or MongoDB Atlas. Clone the repository and install both lockfiles from its root.

```sh
git clone https://github.com/omnagpure/ResolveDesk.git
cd ResolveDesk
npm ci --prefix server
npm ci --prefix client
```

**Local MongoDB.** Start the MongoDB service on port 27017. Alternatively, extract the [Windows Community ZIP](https://www.mongodb.com/docs/v8.0/tutorial/install-mongodb-on-windows-zip/) and run these PowerShell commands from the repository root, adjusting the executable path. Leave this terminal running.

```powershell
New-Item -ItemType Directory -Force .local/data
& 'C:\path\to\bin\mongod.exe' --dbpath .local/data --bind_ip 127.0.0.1
```

**Configuration.** Local defaults work without a file. To override them, copy `server/.env.example` to `server/.env` and edit the copy. For Atlas, allow your IP, create a database user scoped to the demo database and set `MONGODB_URI` to the cluster connection string with a database name. Keep the URI out of client code and Git.

| Setting | Default | Purpose |
| --- | --- | --- |
| MONGODB_URI | mongodb://127.0.0.1:27017/resolvedesk | API data store |
| PORT | 4000 | API port on loopback |
| CLIENT_ORIGIN | http://localhost:5173 | Allowed browser origin |
| API_TARGET | http://127.0.0.1:4000 | Vite proxy target, set in the client terminal if PORT changes |

Start the API and frontend in **separate terminals** from the repository root.

```sh
npm start --prefix server
```

```sh
npm run dev --prefix client
```

Open [the dashboard](http://localhost:5173) and [the health endpoint](http://127.0.0.1:4000/api/health). A new database has an empty queue. If the API exits at startup, check the database process or Atlas connection settings, then restart it.

## Architecture and API

React and Vite serve the dashboard with plain CSS and Lucide icons. The dashboard owns filters, selected ticket and refresh state. A short search delay and AbortController keep stale results from replacing newer ones. TicketDialog uses the same form for creation and editing.

The browser calls `client/src/api.js`. Vite proxies `/api` to Node and Express. Express applies CORS and a 24 KB JSON limit, then dispatches routes. Controllers validate writable fields and query parameters before Mongoose reads or writes MongoDB. The API returns JSON and the client refreshes both the queue and counts after mutations.

| Method | Endpoint | Result |
| --- | --- | --- |
| GET | /api/health | 200 connected, 503 if the database disconnects |
| GET | /api/tickets | Newest first. Optional search, status and priority parameters |
| GET | /api/tickets/:id | One ticket |
| POST | /api/tickets | 201 with the saved ticket |
| PATCH | /api/tickets/:id | 200 with the updated ticket |
| DELETE | /api/tickets/:id | 204 without a body |
| GET | /api/stats | Global total, open, inProgress and resolved counts |

Title requires 3–120 trimmed characters and description requires 10–2000. Assignee is optional up to 100. Priority defaults to Medium and accepts Low, Medium, High or Critical. Status defaults to Open and accepts Open, In Progress or Resolved. MongoDB IDs and timestamps are server-controlled. Search matches literal text in titles and descriptions. The API trims the search term before enforcing its 100-character limit.

Errors include an `error` string. Invalid input returns 400, missing records 404, oversized bodies 413 and unexpected errors 500. A failed initial database connection exits before the listener starts.

## Verification

From the repository root with local MongoDB running on 127.0.0.1:27017, run the following in order. Both integration suites use uniquely named local databases and remove them after testing. They ignore the application's Atlas URI. Browser tests require Google Chrome or set `BROWSER_CHANNEL=msedge` in your shell for Edge.

```sh
npm test --prefix server
npm run build --prefix client
npm run test:browser --prefix client
```

The production frontend is written to `client/dist`. The browser suite serves that build on a temporary port and writes screenshots to `client/screenshots`. For validation and outage checks without a database, run `node --test --test-isolation=none server/test/validation.test.js`. There is no lint script.

**Results, 21 December 2026.** Both clean installs and the production build passed. The local Node test runner reported 20 passed, zero failed with MongoDB 8.0.38. A separate write and read across two Node processes verified persistence. [GitHub Actions](https://github.com/omnagpure/ResolveDesk/actions/workflows/checks.yml) runs the API tests, build and Chrome workflow including refresh, combined filtering, editing, cancellation, deletion and mobile layout checks. Local browser automation was blocked by Windows process permissions.

## Interview notes and limitations

- React state drives rendering. Form data is collected on submit and the dialog stays open if saving fails.
- Express middleware handles common request checks. Explicit field validation blocks unknown keys before Mongoose applies schema rules, timestamps and defaults. PATCH enables update validators.
- MongoDB persists records independently of the Node process. A separate aggregation groups by status so filtering cannot alter dashboard totals.
- The list returns every match. Literal case-insensitive search is simple for a small collection but expensive at scale. Larger deployments need pagination and indexed search.
- There is no audit history or conflict detection. Concurrent changes can overwrite one another. Production use would also need authentication, authorization and operational monitoring.
- If the response to a new ticket is lost, refresh the list before retrying. Duplicate creation is possible because the server does not track repeated requests.

## Code0 reviews

1. **Ticket schema.** The form, API and schema now share constraints. Tests verify trimmed boundaries, strict field handling, update validation and MongoDB indexes.
2. **API validation.** Search trims before checking length. HTTP tests verify literal punctuation and confirm rejected updates leave stored records unchanged.
3. **Frontend recovery.** Failed saves retain edits. Closing a changed form requires confirmation, and correcting a field clears stale errors. A Chrome test interrupts an edit request and retries it against MongoDB.

The [review log](docs/code0-log.md) records the prompts, decisions and verification results.
