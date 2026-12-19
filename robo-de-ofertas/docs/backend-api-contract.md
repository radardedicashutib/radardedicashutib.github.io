# Backend API contract — ROBO DE OFERTAS

Status: specification only. No production API endpoints are deployed by this document.

## Global rules
- HTTPS only.
- Require a valid Supabase Auth access token on every administrative endpoint.
- Verify administrator membership server-side; never trust a role sent by the browser.
- Keep Supabase service-role keys and provider tokens in server-side secret storage only.
- Validate request bodies, enforce pagination caps, and return structured errors.
- Apply per-integration quotas, bounded queues, exponential backoff with jitter, and circuit breakers.
- Respect provider terms, official APIs, consent, opt-out, and platform rate limits.
- Never retry a provider response that indicates an account restriction or policy block without an authorized recovery path.

## Planned endpoints

| Method | Route | Purpose |
|---|---|---|
| GET | /api/health | Service health; no secrets or internal diagnostics |
| GET | /api/dashboard/summary | Admin dashboard aggregates |
| GET, POST | /api/products | List and create products |
| GET, PATCH | /api/products/:id | Read/update one product |
| POST | /api/products/import | Validate and import a product URL through an authorized source |
| GET | /api/categories | List publication categories |
| PATCH | /api/categories/:id | Change category publication policy; admin only |
| GET, POST | /api/approvals | Review queue and create approval requests |
| POST | /api/approvals/:id/decision | Approve or reject with reviewer identity and audit log |
| GET | /api/publication-jobs | Inspect queued/sent/failed jobs |
| POST | /api/publication-jobs/:id/cancel | Cancel a queued job |
| GET | /api/robots/status | Read robot status |
| POST | /api/robots/:key/pause | Pause one robot/integration |
| POST | /api/robots/:key/resume | Resume only after health and quota checks |
| GET | /api/activity | Paginated audit trail |

## Publication safety gate
Before a job can be dispatched, the server must verify:
1. Product is approved and not archived.
2. Destination URL resolves to an allowed domain and is not malformed.
3. Affiliate URL is generated or verified through an authorized affiliate integration.
4. Category is active and mapped to the intended group.
5. Sex Shop category has an explicit human approval record.
6. Consent and group publication permissions are valid.
7. Per-provider and per-group rate limits allow the operation.
8. No circuit breaker, pause flag, or provider restriction is active.

## Job lifecycle
`queued -> running -> sent`
- Retryable transient failures: return to queued with bounded exponential backoff.
- Validation failures: mark failed and record a safe reason.
- Provider restriction, rate-limit exhaustion, or policy block: pause the affected integration and alert an administrator.
- Manual cancellation: mark cancelled; never silently requeue.

## Required tests before launch
- Unauthenticated requests receive 401.
- Authenticated non-admin requests receive 403.
- Admin can access only permitted resources.
- A user cannot approve their own sensitive publication if separation of duties is enabled.
- Sex Shop jobs cannot dispatch without approval.
- Duplicate product fingerprints are rejected or merged safely.
- Opted-out members are never added to promotional contact flows.
- Rate limits and circuit breakers stop dispatch under simulated provider errors.
- Logs redact access tokens, secrets, phone numbers, and other unnecessary personal data.
