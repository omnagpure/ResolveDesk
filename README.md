# ResolveDesk

[![ResolveDesk checks](https://github.com/omnagpure/ResolveDesk/actions/workflows/checks.yml/badge.svg)](https://github.com/omnagpure/ResolveDesk/actions/workflows/checks.yml)

ResolveDesk is a MERN incident tracker for small IT teams. It gives each reported problem a ticket so you can see who owns it, how urgent it is and whether it has been resolved.

**Single-user demo.** There is no sign-in or access control. Run it locally with synthetic data. It is not production-ready.

## Features

- Create, inspect, assign and edit tickets. Deletion requires confirmation.
- Track open, in-progress and resolved incidents on desktop or mobile.
- Search titles and descriptions, then combine status and priority filters. Dashboard totals always cover the entire queue.
- Retry a failed edit without retyping it. The dialog asks before discarding unsaved changes.

## Screenshots and demo

![Desktop dashboard showing four tickets, two open, one in progress and one resolved](docs/screenshots/dashboard.png)

| Mobile queue | Ticket details |
| --- | --- |
| <img src="docs/screenshots/mobile.png" width="260" alt="Mobile dashboard with filters and four incidents"> | <img src="docs/screenshots/details.png" width="260" alt="VPN ticket showing priority, assignee, status and edit controls"> |

The screenshots use sample tickets from the [browser test](client/test/browser.js). A new database starts empty. After [starting the app](#quick-start), try this workflow.

1. Select **New ticket**. Enter **VPN drops** as the title and **Remote staff disconnect every ten minutes** as the description. Choose **High** and click **Create ticket**.
2. Search for **remote** and filter by **High** and **Open**.
3. Open the row, choose **Edit ticket**, assign an owner and change the status to **In Progress**. Click **Save changes**. The ticket disappears from the Open results, and the In progress count increases.
4. Click **Clear filters** and reload the page. Reopen the saved ticket, mark it **Resolved** and save. Open it again to try **Delete** and **Cancel** before confirming deletion.

## Quick start

Use Node.js 24 LTS or 26, npm, and MongoDB Community Server 8.x or MongoDB Atlas. Clone the repository and install the server and client dependencies from its root.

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

## Technologies and architecture

| Layer | Technologies | Responsibility |
| --- | --- | --- |
| [Client](client/src) | React 19, Vite, CSS, Lucide | Render the dashboard, manage filters and reuse one form for creation and editing |
| [API](server/src) | Node.js, Express 5 | Route requests, validate fields and filters, and return JSON errors |
| [Data](server/src/Ticket.js) | MongoDB, Mongoose 8 | Store tickets, maintain timestamps and index common list queries |
| [Shared rules](shared/ticket.mjs) | JavaScript ES modules | Keep field limits, defaults, priorities and statuses consistent across layers |

When you save an edit, [the API client](client/src/api.js) sends a PATCH request through Vite’s `/api` proxy. Express applies CORS and a 24 KB JSON limit. The controller rejects unknown or protected fields before Mongoose validates the update and writes it to MongoDB.

After a successful save, React refreshes the filtered queue and the global counts in parallel. A separate MongoDB aggregation groups all tickets by status. During search, the dashboard waits 250 ms and cancels outdated requests to prevent stale results from replacing newer ones.

### REST API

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

## Testing

Start MongoDB locally on `127.0.0.1:27017` and run these commands in order from the repository root. Both integration suites create temporary local databases and remove them after testing. They ignore the application's Atlas URI. The browser test uses Google Chrome by default. To use Edge in PowerShell, run `$env:BROWSER_CHANNEL = 'msedge'` first.

```sh
npm test --prefix server
npm run build --prefix client
npm run test:browser --prefix client
```

The production frontend is written to `client/dist`. The browser suite serves that build on a temporary port and writes screenshots to `client/screenshots`. For validation and outage checks without a database, run `node --test --test-isolation=none server/test/validation.test.js`. There is no lint script.

**Results on 21 December 2026**

| Check | Result | Coverage |
| --- | --- | --- |
| [Node.js and Supertest](server/test) | 20 passed, 0 failed | Validation, API errors, CRUD, persistence after reconnecting, search, filters and counts |
| Vite production build | Passed | Frontend compilation and bundling |
| [Playwright](client/test/browser.js) in Edge | Passed | Desktop and mobile layouts, refresh, filters, failed saves, retry, discard prompts and deletion |

[GitHub Actions](https://github.com/omnagpure/ResolveDesk/actions/workflows/checks.yml) installs dependencies from both lockfiles, runs the backend tests against MongoDB 8, builds the client and runs the browser test in Chrome on each push and pull request.

## Known limitations

- The demo has no accounts or permissions. Anyone who can reach the API can modify tickets.
- The list returns every match. Literal case-insensitive search is simple for a small collection but expensive at scale. Larger deployments need pagination and indexed search.
- There is no audit history or conflict detection. Concurrent changes can overwrite one another. Production use would also need authentication, authorization and operational monitoring.
- If the response to a new ticket is lost, refresh the list before retrying. Duplicate creation is possible because the server does not track repeated requests.

## Code0 usage experience

I used Code0 in VS Code for three read-only reviews. I evaluated the suggestions and verified the changes separately.

| Development activity | What Code0 identified | What changed and how I checked it |
| --- | --- | --- |
| Review the ticket schema | The form and server repeated field limits and allowed values. | Moved the rules into [a shared module](shared/ticket.mjs). Tests check trimmed boundaries, invalid priorities and unknown fields. |
| Check PATCH and search validation | Protected fields were already blocked, but surrounding spaces counted toward the search limit. | Trimmed the search before measuring it. HTTP tests verify literal punctuation and confirm that nine rejected updates leave the stored ticket unchanged. |
| Review failed saves | Edits survived a failed request, but closing the dialog could discard them. Code0 suggested interrupting a save and retrying it. | Added a discard prompt and cleared stale errors on input. Playwright blocks one PATCH, checks the draft, retries and verifies the same ticket was updated. |

The failed-save review led to a reproducible test. Reading the code explained why the form stayed open. Reopening the ticket after a retry confirmed that MongoDB stored the edits. The [review log](docs/code0-log.md) includes the prompts, decisions, deferred suggestions and test outcomes.
