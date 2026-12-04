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

Product results always require `availability: available` and an approved
producer profile linked by its owner User ID.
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

## Business requests and offers

The `BusinessRequest` model stores each request with the posting café's User
ObjectId and its display name at publication time. The `BusinessOffer` model
stores the request reference, the supplier's User ObjectId and display name,
and the proposed terms. A unique `(requestId, producerId)` index is installed
at server startup to enforce one saved offer per supplier per request.

All routes require an active account and send `Cache-Control: no-store`.
The API uses `producer` for the supplier role and `cafe` for the business role.

| Method and path | Caller | Behavior |
| --- | --- | --- |
| `POST /api/v1/business-requests` | Café | Publishes a request and returns `201` with `{ data }` |
| `GET /api/v1/business-requests` | Café or supplier | Lists the café's own requests or all published requests for a supplier |
| `GET /api/v1/business-requests/:requestId` | Owner café or supplier | Returns the request as `{ data }`. For suppliers, `hasSubmittedOffer` describes only the caller's offer |
| `POST /api/v1/business-requests/:requestId/offers` | Supplier | Returns `201` for the first saved offer. A repeat submission returns `200` with the original offer |
| `GET /api/v1/business-requests/:requestId/offers` | Owner café | Lists the offers received for the request |

Both list routes accept `page` (default 1) and `limit` (default 12, maximum 50).
They return `{ data, meta: { page, limit, total, totalPages } }`, newest first.
The supplier's list also includes `hasSubmittedOffer` per request. Request
and offer responses include the display fields, `id`, and `createdAt`.
The API derives owner IDs and business names from the authenticated user and
keeps account IDs and contact details out of responses. Café access to a
different café's request or offers returns `404`.

Example café request body:

```json
{
  "title": "Croissants for the breakfast menu",
  "description": "Fresh butter croissants for our weekly breakfast service.",
  "product": "Butter croissants",
  "quantity": 50,
  "delivery": "Every Monday before 08:00",
  "location": "Riyadh, Al Olaya",
  "unitPrice": 12.5
}
```

`title`, `description`, `product`, `delivery`, and `location` accept a
string or an `{ en, ar }` object with both translations. A string is used
as entered in both locales. Quantity is a positive whole number of pieces.
`unitPrice` is a positive SAR amount with up to two decimal places. Delivery
is a text description so a café can specify recurring supply or a one-off date.
Use a delivery area that you can share with suppliers.

Example supplier offer body:

```json
{
  "details": "We can bake and pack 50 croissants each week.",
  "unitPrice": 11.75,
  "deliveryDays": 3,
  "deliveryTime": "07:30",
  "providesDelivery": true
}
```

`deliveryDays` is a whole number from 1 to 365. `deliveryTime` is a local
24-hour time in `HH:mm` format. The API rejects invalid fields and extra keys.
This flow ends with a saved offer that the café can review. Orders continue
through the separate checkout flow.

### Development fixtures and integration test

From the repository root, use `npm --prefix app/server run seed:business-requests`
with the backend configured for a **local development** database. The script
inserts the original three fictional dashboard examples and keeps existing
fixtures stable on reruns.

The HTTP integration test uses the existing development/test authentication
headers with valid User ObjectIds. It exercises validation, account visibility,
concurrent submissions, and offer retrieval using a disposable database on
`127.0.0.1:27017`. With local MongoDB running, you can enable it from the
repository root in PowerShell:

```powershell
$env:NAMEER_BUSINESS_REQUEST_INTEGRATION_TESTS = '1'
npm --prefix app/server test
Remove-Item Env:NAMEER_BUSINESS_REQUEST_INTEGRATION_TESTS
```

## Producer verification storage

A producer can store one current `verificationApplication` with its own
MongoDB ObjectId. Existing producer records can omit it. The application
stores a snapshot of the producer authorization and health certificate fields
already collected during onboarding. Its ID can be used as a notification's
`verificationApplicationId`.

The application defaults to `pending` and records `submittedAt`. A decision
of `approved` or `rejected` requires a review with the admin's User ID, review
time, and a trimmed reason of 1–1,000 characters. The whole application is
excluded from default queries. Existing public API responses continue to
select only their public fields.

### Submit a verification application

`POST /api/v1/producers/me/verification` requires an active producer account.
Send no body or send `{}` to use the verification fields already saved at
onboarding. For replacement details, send all seven onboarding verification
fields as a JSON object. The endpoint rejects partial details and server-owned
fields such as `status` and `reviewerId`.

A successful request returns `201 Created` and `Cache-Control: no-store`.
The response contains the saved application ID, status, and submission time.

```json
{
  "data": {
    "id": "674ce1fcb75184e81042ab11",
    "status": "pending",
    "submittedAt": "2026-12-02T10:00:00.000Z"
  }
}
```

A single conditional database write stores the snapshot and sets both the
application status and producer status to `pending`. Resubmission after a
rejection replaces the current snapshot and generates a new application ID.
Pending and approved applications cannot be replaced. An already approved
catalog profile also blocks submission. The API retains only the current
application.

- `400 VALIDATION_ERROR` for invalid request data or incomplete saved details.
- `401` for missing authentication or a missing local account.
- `403` for a non-producer or suspended account.
- `404 PRODUCER_PROFILE_NOT_FOUND` when valid submission details have no
  matching producer profile.
- `409 VERIFICATION_SUBMISSION_CONFLICT` for a pending or approved application,
  or an approved producer profile.

`Producer.status` controls product creation, updates that leave a product
available, public catalog browsing, public product detail, and new order
placement. Product checks resolve the producer through `Producer.ownerId`.
Pending, rejected, and missing producer profiles cannot publish. Owners can
still edit or unpublish existing products when the resulting availability is
`unavailable`. The existing approval requirement for creating any product
also applies to products created as unavailable. `User.status` separately
controls account access.

Catalog profile edits and onboarding set `pending` only for a new producer
profile. They preserve existing decisions and the submitted application
snapshot. Updating source details in onboarding does not amend the reviewed
snapshot. The current workflow supports resubmission after rejection. A
re-verification policy for approved producers who change verification-relevant
details is still to be defined.

### List verification applications

`GET /api/v1/admin/verifications` requires an active admin account and
returns only producer profiles with a submitted application. Use the optional
`status` filter (`pending`, `approved`, or `rejected`) to filter by application
status. Applications are ordered newest first, with the application ID breaking
ties. Pagination defaults to page `1` and limit `12`; limits are capped at `50`.

For example, `GET /api/v1/admin/verifications?status=pending&page=1&limit=12`
returns `200 OK` and `Cache-Control: no-store`:

```json
{
  "data": [
    {
      "id": "674ce1fcb75184e81042ab11",
      "producer": {
        "id": "674ce1fcb75184e81042ab12",
        "name": { "en": "Example Bakery", "ar": "Example Bakery" },
        "city": "Riyadh"
      },
      "status": "pending",
      "submittedAt": "2026-12-02T10:00:00.000Z"
    }
  ],
  "meta": { "page": 1, "limit": 12, "total": 1, "totalPages": 1 }
}
```

Document contents, review metadata, and account contact details are excluded.
When no applications match, the endpoint returns `200 OK` with an empty
`data` array and zero totals. Invalid or unknown query parameters return
`400 VALIDATION_ERROR`. Missing authentication returns `401`; a non-admin
or suspended account receives `403`.

### Get verification application details

`GET /api/v1/admin/verifications/:applicationId` requires an active admin
account. It looks up the current application by its MongoDB ObjectId and
returns `200 OK`, `Cache-Control: no-store`, and `{ "data": { ... } }`.

The response includes the same application and producer summary fields as
the list. The `details` object holds all seven submitted verification fields
from the stored snapshot. Both supporting documents are returned inline as
`{ "fileName", "mimeType", "dataUrl" }`, using the existing data URL format.
The `review` object contains `reviewedAt`, `reviewerId`, and `reason` when
present, and is `null` for an unreviewed application. Unrelated account
details and internal storage fields are excluded.

- `400 VALIDATION_ERROR` for a malformed application ID.
- `401` for missing authentication or a missing local account.
- `403` for a non-admin or suspended account.
- `404 VERIFICATION_APPLICATION_NOT_FOUND` for an unknown application ID,
  including an ID replaced by resubmission.

### Review a verification application

`PATCH /api/v1/admin/verifications/:applicationId` requires an active admin
account. Submit `{ "status": "approved", "reason": "Documents verified" }`
or use `"rejected"` for a rejection. A trimmed reason of 1–1,000 characters is
required for either decision. The server assigns the reviewer and timestamp.

Only a pending application can be reviewed. A single conditional update sets
the application status, producer catalog status, and review metadata together.
The producer's account status and the submitted snapshot are preserved.
Successful responses return `200 OK` with `Cache-Control: no-store`:

```json
{
  "data": {
    "id": "674ce1fcb75184e81042ab11",
    "status": "approved",
    "review": {
      "reviewerId": "674ce1fcb75184e81042ab12",
      "reviewedAt": "2026-12-02T11:00:00.000Z",
      "reason": "Documents verified"
    }
  }
}
```

- `400 VALIDATION_ERROR` for an invalid ID, decision, reason, or unknown field.
- `401` for missing authentication or a missing local account.
- `403` for a non-admin or suspended account.
- `404 VERIFICATION_APPLICATION_NOT_FOUND` for an unknown application ID.
- `409 VERIFICATION_REVIEW_CONFLICT` when the current application has already
  been reviewed, including when another review won a concurrent decision.

### Verification decision notifications

After an admin's decision is saved, the submitting producer receives
`verification_approved` or `verification_rejected`. The recipient is the
producer profile's owner User ID. The notification links to the application
ID and carries no submitted documents, reviewer details, or review reason.
The unique recipient-and-event index prevents duplicate delivery using
`verification:<applicationId>:<status>` as the event ID.

The notification is a separate write, as with order notifications. If it
fails, the server logs the event ID and still returns the saved decision.
There is no retry or backfill, so insertion failures or process interruptions
can leave a saved decision without a notification. Pending submissions do not
trigger notifications.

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

### Order notifications

Once an order is saved as `placed`, its producer receives a notification.
After a successful status change, the café receives notifications for
`accepted`, `rejected`, `preparing`, `ready`, and `completed`. The producer
receives the `cancelled` notification when the café cancels a placed order.
Recipients are the User IDs stored on the order.

Order writes and notification inserts are separate database operations.
Rejected requests and unsuccessful order writes create no notification.
The notification's unique recipient and event index prevents a second delivery
for the same order and status. If notification insertion fails after an order
write, the server logs the event ID and returns the successful order response.
There is no automatic retry or backfill, so an insert failure or a process
interruption between the writes can leave a saved order without a notification.

## Producer dashboard

`GET /api/v1/dashboards/producer` requires an active producer account. It
returns `200 OK` with `{ data }` and `Cache-Control: no-store`. All order and
product queries use the User ID from authentication.

- `businessName` is the producer catalog's localized name (`en` and `ar`),
  or `null` when the catalog profile or its name is missing.
- `currency` is `SAR`, the assumed currency for all stored order amounts.
- `reportingPeriod` gives the current month-to-date UTC instants `start` and
  `end` and the `Asia/Riyadh` time zone. The start is inclusive and the
  end is exclusive.
- `monthlyRevenue` sums persisted `Order.totalAmount` for orders completed
  within that period. This measures completed order value. Payment settlement
  is outside the calculation. `completedOrdersThisMonth` counts the same orders.
- `revenueChangePercent` compares against the previous month's equivalent local
  day and time. If the previous month lacks that date, the comparison uses the
  full previous month. The value is `null` when the prior total is zero or
  absent.
- `salesByDay` contains seven `{ date, amount }` buckets, oldest first, from
  six Riyadh calendar days ago through today. Dates use `YYYY-MM-DD` and
  days with no completed value have amount `0`.
- `monthlyTarget` is `null`.
- `recentProducts` contains up to three products, newest by creation time,
  with `id`, localized `name`, `category`, `price`, `quantity`, and
  `availability`. Unavailable products are included for the owner.

The order status update writes `completedAt` together with the successful
transition to `completed`. Historical orders without that field are excluded
from all dashboard date-based counts, sums, and comparisons. Their completion
dates are unknown. Accounts without data receive zero totals, seven zero
sales buckets, and an empty product list.

## Café dashboard

`GET /api/v1/dashboards/cafe` requires an active café account. It returns
`200 OK` with `{ data }` and `Cache-Control: no-store`. All order queries
use the café User ID from authentication.

- `currency` is `SAR`, the project currency assumption.
- `activeOrderCount` counts all of the café's orders in `placed`, `accepted`,
  `preparing`, or `ready`.
- `recentActiveOrders` and `recentPastOrders` each contain up to five orders,
  newest by `createdAt`, with the order ID breaking timestamp ties.
  Past statuses are `completed`, `rejected`, and `cancelled`.
- Each row contains `id`, `createdAt`, the stored `status`, `totalAmount`
  from the saved order, and `producerName`. The name is localized (`en`
  and `ar`) and comes from the current catalog profile via `Producer.ownerId`.
  It is `null` when no name is available.

A café without orders receives a zero active count and two empty arrays.

## Admin dashboard

`GET /api/v1/dashboards/admin` requires an active admin account and returns
`200 OK`, `{ data }`, and `Cache-Control: no-store`.

- `totalAccounts` includes every User, including admins. `accountCountsByStatus`
  uses account access statuses `active` and `suspended`.
- `approvedProducers` counts approved Producer profiles with an owner User ID.
  `pendingVerificationApplications` counts current submitted applications
  with an application ID and pending status.
- `totalOrders` counts every stored order. `orderCountsByStatus` includes all
  seven stored order statuses. Both status distributions include zero buckets.
- `completedOrderValue` sums stored `totalAmount` for completed orders across
  all dates, including completed orders without `completedAt`. The `currency`
  field is `SAR`. The sum represents order value rather than payment settlement.
- `recentStores` contains up to five producer and café accounts, with `id`,
  `businessName`, `role`, account `status`, and `createdAt`.
- `recentOrders` contains up to five orders, with `id`, `cafeName`, `status`,
  `totalAmount`, and `createdAt`. Café names come from the linked café account.

Both lists sort newest first with IDs breaking creation-time ties. Names use
current business profile names or `null` when unavailable. An empty dataset
returns zero totals and empty recent lists.

## Notifications

`GET /api/v1/notifications` lists notifications for the signed-in user. It
requires an active local account through the existing Clerk authentication
middleware. The recipient is taken from that account.

Use `page` (default `1`) and `limit` (default `12`, maximum `50`). Both must
be positive integers. Invalid values and unknown query parameters return
`400 VALIDATION_ERROR`. Results are sorted newest first, with notification ID
breaking timestamp ties. Successful responses use `Cache-Control: no-store`.

```json
{
  "data": [
    {
      "id": "674ce1fcb75184e81042ab11",
      "type": "order_placed",
      "orderId": "674ce1fcb75184e81042ab12",
      "verificationApplicationId": null,
      "createdAt": "2026-12-02T10:00:00.000Z",
      "readAt": null
    }
  ],
  "meta": { "page": 1, "limit": 12, "total": 1, "totalPages": 1 }
}
```

The unrelated reference is `null`. `readAt` is `null` for unread items and an
ISO timestamp for read items. For a user with no notifications, the API returns
`200 OK` with `{"data":[],"meta":{"page":1,"limit":12,"total":0,"totalPages":0}}`.
A page beyond the last page also returns an empty `data` array while preserving
the recipient's totals. Authentication errors use the shared API error envelope.

### Mark one notification as read

`PATCH /api/v1/notifications/:notificationId/read` uses the same authentication
as the list endpoint and accepts no required body. It sets `readAt` for a
notification owned by the signed-in user and returns `200 OK` with
`{ "data": { ... } }` containing the same notification fields as a list item.
Repeating the request returns the original read timestamp. Successful responses
use `Cache-Control: no-store`.

- `400 VALIDATION_ERROR` for a malformed MongoDB ObjectId.
- `404 NOTIFICATION_NOT_FOUND` for a missing notification or one owned by
  another user.

### Mark all notifications as read

`PATCH /api/v1/notifications/read-all` requires the same authentication as
the list endpoint and needs no request body. It sets `readAt` on unread
notifications for the signed-in user and preserves existing read timestamps.

The endpoint returns `200 OK` with `Cache-Control: no-store` and the number of
notifications updated, for example `{ "data": { "updatedCount": 3 } }`.
When there are no unread notifications, it returns
`{ "data": { "updatedCount": 0 } }` with the same status.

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
