# Catalog API

## Endpoints

- `GET /api/v1/products`
- `GET /api/v1/producers`

Both endpoints return `{ "data": [], "meta": { "page": 1, "limit": 12, "total": 0, "totalPages": 0 } }`.
The page defaults to `1`; the limit defaults to `12` and is capped at `50`.

### Product query

| Parameter | Values | Behavior |
| --- | --- | --- |
| `q` | Text | Searches localized product names and descriptions |
| `category` | `sweets`, `bakery`, `savory`, `beverages` | Filters by category |
| `city` | Producer city | Filters by the producer's city |
| `sort` | `newest`, `price_asc`, `price_desc`, `rating` | Sort order; defaults to `newest` |
| `page` | Positive integer | 1-based page number |
| `limit` | Positive integer | Page size, clamped to `50` |

Product results always require `isAvailable: true` and `producerStatus: approved`.
Product items use the localized `Product` shape from the client API; availability
is represented as `available` or `unavailable`.

Producer results include only approved profiles and expose `id`, localized name
and description, city, optional logo URL, and rating. Contact details and
verification documents are not returned.

## Local fixtures

With the backend environment configured and MongoDB running, seed repeatable
catalog fixtures with `npm run seed:catalog`. The fixtures include unavailable
products and an unapproved producer so browse filtering and public-field
restrictions can be verified.

Example:

```sh
curl 'http://localhost:4000/api/v1/products?q=sourdough&category=bakery&city=Riyadh&sort=price_asc&page=1&limit=12'
curl 'http://localhost:4000/api/v1/producers?page=1&limit=12'
```

## Order model and status lifecycle

The order model snapshots each product name and unit price, stores the café and
producer IDs, delivery time, localized note, and calculated total. Order status
starts as `placed`. Allowed transitions are:

```text
placed -> accepted | rejected | cancelled
accepted -> preparing -> ready -> completed
```

Rejected, cancelled, and completed orders are terminal. Cancellation is allowed
only while placed. `transitionOrderStatus` applies a transition atomically and
returns a conflict if the requested transition is invalid or the order changed
concurrently.

This adds the model and service only; order HTTP routes and authentication are
not implemented yet.

Run the state-machine tests with `npm run test:orders`.

## Current user

`GET /api/v1/users/me` requires a valid Clerk session and an active local
account. It returns `200 OK` with `{ user: { id, name, email, role, status,
profileCompleted } }` and `Cache-Control: no-store`.

The readable-field assumption is that the signed-in user can see their own
Nameer account ID, name, email, role, status, and profile completion flag.
The allowlist excludes the Clerk ID, timestamps, and the entire stored business
profile, including registration and verification documents, pending agreement on
which business fields can be returned.

The API returns `401 UNAUTHORIZED` for a missing session,
`401 ACCOUNT_NOT_PROVISIONED` when the session has no local account, and
`403 ACCOUNT_SUSPENDED` for a suspended account. Errors use the shared API
error envelope.
