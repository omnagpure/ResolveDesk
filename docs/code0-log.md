# Code0 review log

Three read-only reviews were conducted with CodeZero AI IDE in VS Code. The implementation decisions and test results below were recorded separately from Code0’s suggestions.

## 1. Ticket schema — reviewed and tested

- Date and task — 21 December 2026. Review Mongoose validation, defaults and edge cases.
- Actual prompt — “Review server/src/Ticket.js for schema validation, default values and missing edge cases. Suggest improvements.”
- Code0 findings — No schema bug found. The review flagged duplicate limits and option lists, missing indexes, silent removal of unknown fields and gaps in schema tests. Code0 performed a read-only review.
- Accepted — Shared frozen rules in `shared/ticket.mjs` now drive the form, API and Mongoose schema. Status labels map to the stats response keys. Strict mode throws on unknown fields. The three indexes include the full newest-first sort with the ID tie-breaker, with status and priority prefixes for filtered views.
- Deferred — Keep the current request errors because the API already validates incoming fields. Keep the existing literal search and reopening behavior. Text search and resolution tracking would change the product requirements.
- Independent checks — `npm test --prefix server` and `npm run build --prefix client`.
- Outcome — All 15 tests passed with local MongoDB. The new tests cover trimmed boundaries, invalid priority, unknown keys, rejected updates without data loss and actual index definitions. The production build passed.

## 2. API validation — reviewed and tested

- Date and task — 21 December 2026. Review the PATCH allowlist and literal ticket search.
- Actual prompt — “Review server/src/validation.js and server/test/validation.test.js. Can a PATCH change protected fields or a search unintentionally act as a regular expression? Suggest improvements.”
- Code0 findings — The allowlist rejects protected fields and search escapes regex punctuation. Code0 suggested trimming before measuring search length, naming unknown fields and expanding validation and HTTP tests. It reviewed the code without running tests.
- Accepted — Measure the 100-character search limit after trimming. Identify short, simple unknown field names and use a generic message for other keys. Add tests for missing and blank required fields, punctuation, repeated filters and protected keys mixed with an otherwise valid PATCH.
- Independent assessment — The existing Supertest suite in `server/test/tickets.test.js` already exercises an isolated MongoDB database, including invalid IDs. Extended it directly. The schema throws on unknown fields. Kept the tested escaping and explicit filter construction without adding a global Mongoose setting.
- Independent checks — `npm test --prefix server`. The first run exposed a test client serialization issue. Sending raw JSON preserved the own `__proto__` key.
- Outcome — All 20 tests passed. Each of nine rejected PATCH requests returned 400 and a subsequent GET matched the original ticket, including its timestamps. A padded literal search matched the expected record and `.*` matched none.

## 3. Frontend recovery — reviewed and tested

- Date and task — 21 December 2026. Review error handling and draft retention during a failed ticket save.
- Prompt — “Review client/src/TicketDialog.jsx and client/src/api.js. If saving fails, can the user retry without losing their edits? Suggest one manual test.”
- Code0 findings — The form stays mounted after a failed save. Escape, Close or Cancel could still discard the edits. A stale server error could appear alongside a new validation message. Code0 suggested blocking a PATCH, checking the draft and then retrying with the network restored.
- Accepted — Confirm before discarding changed fields, show one focused error, disable fields during submission and preserve drafts after failures. A missing ticket now prompts the user to copy their edits. If creation cannot be confirmed, the message advises refreshing the list before retrying.
- Deferred — A full idempotency mechanism for creation requires server-side tracking. Retrying an unconfirmed POST can still create a duplicate.
- Independent checks — `npm test --prefix server`, `npm run build --prefix client` and `npm run test:browser --prefix client`. The Chrome test automates the suggested network interruption with Playwright and retries against the real API and an isolated MongoDB database.
- Outcome — All 20 backend tests, the build and the [Chrome workflow](https://github.com/omnagpure/ResolveDesk/actions/runs/50739222564) passed. The blocked PATCH preserved title, description and status. The focused error cleared on input. Declining discard kept the form open for Escape, Cancel and Close. Retry saved the same ticket with a newer timestamp, and reopening showed the new description. A simulated 404 preserved the draft. An interrupted create displayed the warning.
