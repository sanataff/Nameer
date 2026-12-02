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

## Producer profile endpoints

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /api/v1/producers/me/profile` | Signed in, `producer` role | Return the caller's catalog profile plus review status |
| `PUT /api/v1/producers/me/profile` | Signed in, `producer` role | Create or replace the caller's catalog profile; edits re-enter review |
| `GET /api/v1/producers/:producerId` | Public | Return one approved producer; pending/rejected profiles return 404 |

`PUT` body:

```json
{
  "name": { "en": "Layla Bakery", "ar": "مخبز ليلى" },
  "description": { "en": "Daily bread and pastries", "ar": "خبز ومعجنات يومية" },
  "city": "Riyadh",
  "logoUrl": "https://example.com/logo.png"
}
```

`ownerId` links a Producer to its User. It is optional with a sparse unique
index so existing demo fixtures remain valid; after changing the index, run
`Producer.syncIndexes()` or drop the old `ownerId_1` index once locally.
`PATCH /api/v1/auth/profile` mirrors the producer's business name and city into
the Producer document so new producers appear in the catalog.

## Producer profile endpoints

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /api/v1/producers/me/profile` | Signed in, `producer` role | Return the caller's catalog profile plus review status |
| `PUT /api/v1/producers/me/profile` | Signed in, `producer` role | Create or replace the caller's catalog profile; edits re-enter review |
| `GET /api/v1/producers/:producerId` | Public | Return one approved producer; pending/rejected profiles return 404 |

`PUT` body:

```json
{
  "name": { "en": "Layla Bakery", "ar": "مخبز ليلى" },
  "description": { "en": "Daily bread and pastries", "ar": "خبز ومعجنات يومية" },
  "city": "Riyadh",
  "logoUrl": "https://example.com/logo.png"
}
```

`ownerId` links a Producer to its User. It is optional with a sparse unique
index so existing demo fixtures remain valid; after changing the index, run
`Producer.syncIndexes()` or drop the old `ownerId_1` index once locally.
`PATCH /api/v1/auth/profile` mirrors the producer's business name and city into
the Producer document so new producers appear in the catalog.

## Orders

All order endpoints require a signed-in active account. Only cafés can place
orders. Cafés and producers can list or retrieve orders where they are a
participant; another participant's order is returned as `404 ORDER_NOT_FOUND`.
Administrators do not have order access.

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/api/v1/orders` | Café |
| `GET` | `/api/v1/orders` | Café or producer; own orders only |
| `GET` | `/api/v1/orders/:orderId` | Café or producer participant |
| `PATCH` | `/api/v1/orders/:orderId/status` | Producer participant; café may cancel while placed |

`POST /api/v1/orders` accepts one producer per order. All products must exist,
be available, have sufficient listed quantity, and belong to an approved
producer. The server snapshots each product's localized name and current unit
price; the client cannot supply prices, totals, participant IDs, or status.
Product quantities are validated but are not reserved or decremented.

The order stores the café's user id and the producer's **user** id (the same id
`Product.producerId` holds); the producer's catalog profile is linked to that
account through `Producer.ownerId`.

```json
{
  "items": [{ "productId": "66b000000000000000000001", "quantity": 2 }],
  "address": "Olaya, Riyadh",
  "payment": "cash"
}
```

`address` (1–300 characters) and `payment` (`mada` or `cash`) are required and
match the checkout screen. `deliveryAt` (ISO 8601) and `note` (`{ en, ar }`)
are optional because the current checkout form does not collect them.

Orders start as `placed`; transitions are enforced atomically:

```text
placed -> accepted | rejected | cancelled
accepted -> preparing -> ready -> completed
```

Only the producer may accept, reject, prepare, mark ready, or complete. Only the
café may cancel, and only while the order is placed. Rejected, cancelled, and
completed orders are terminal. Invalid transitions return `409
INVALID_ORDER_TRANSITION`; concurrent status changes return `409
ORDER_STATUS_CONFLICT`.

`GET /api/v1/orders` returns `{ "data": [], "meta": { "page": 1, "limit": 12,
"total": 0, "totalPages": 0 } }`. `page` defaults to `1`; `limit` defaults to
`12` and is capped at `50`.

Run the order schema, access-control, and state-machine tests with
`npm run test:orders`.

## Current user

`GET /api/v1/users/me` reads the signed-in user's account. `PATCH
/api/v1/users/me` updates the signed-in user's business details. Both require
a valid Clerk session and an active local account. Both return `200 OK` with
`{ user: { id, name, email, role, status, profileCompleted, profile } }` and
`Cache-Control: no-store`.

### Editable and readable fields

The editable-field assumption is that café and producer accounts can change
`businessName`, `phone`, `city`, and `district`. These are the business name,
contact number, and general location shown by the account settings UI. The
API uses the onboarding validation and length limits for these four fields.
PATCH requires a `profile` object containing at least one of them.

```json
{ "profile": { "businessName": "Example Café", "city": "Riyadh" } }
```

The response exposes only those four business fields when present and valid.
For admins and accounts without a stored business profile, `profile` is `null`.
Café and producer accounts can supply these details before completing
onboarding. PATCH preserves omitted fields and leaves `profileCompleted` as-is.
Name and email are visible to the account owner and remain Clerk-managed.
Identifiers, role, status, completion flags, detailed address fields, legal
registration details, tax details, and verification documents are outside the
PATCH allowlist. The response also excludes Clerk IDs, timestamps, and stored
business fields outside the four-field allowlist.

### Errors

- `400 VALIDATION_ERROR` for a missing, empty, invalid, or unsupported body.
- `401 UNAUTHORIZED` for a missing session and `401 ACCOUNT_NOT_PROVISIONED`
  when the session has no local account.
- `403 ACCOUNT_SUSPENDED` for a suspended account and `403 FORBIDDEN` when an
  admin attempts to edit a business profile.
- `409 ACCOUNT_CHANGED` if the account no longer matches the authenticated
  role and active status when the update is applied.

Errors use the shared API error envelope.
