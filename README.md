# Nameer

Nameer is a React and TypeScript web application using React Router Framework Mode in SPA mode, Vite, Tailwind CSS, and shadcn/ui components. The interface supports Arabic (RTL) and English (LTR).


## Requirements

- Git
- Node.js (use a current LTS release)
- npm (included with Node.js)

## Get started

Clone the repository and install the exact dependency versions from the lockfile:

```bash
git clone https://github.com/sanataff/Nameer.git
cd Nameer
npm ci
```

Start the local development server:

```bash
npm run dev
```

Vite prints the local URL in the terminal (usually `http://localhost:5173`).

## Business requests

Cafés can publish supplier requests and review the offers they receive at
`/business/requests`. Open **Supplier requests** from the café navbar, or use the
custom order link on the product browse page. Supplier accounts can open the
**Business requests** cards on `/supplier/dashboard` and submit an offer. The
dashboard reads the submitted status from MongoDB after a refresh.

To try the complete flow locally:

1. Start MongoDB. Install the backend dependencies with `npm --prefix app/server ci`.
2. Set `MONGODB_URI`, `CLERK_PUBLISHABLE_KEY`, and `CLERK_SECRET_KEY` in
   `app/server/.env`. Set `VITE_CLERK_PUBLISHABLE_KEY` in the project root
   `.env` for the same Clerk instance. The Vite proxy expects port 4000.
3. Run `npm --prefix app/server run dev` and `npm run dev` in separate terminals.
4. Sign in as a café and publish a request. In a separate session, sign in as a
   supplier, open the request, and submit an offer. Reload the supplier dashboard
   to see **Offer sent**, then return to the café's request and open **View offers**.

A new database starts with an empty board. To insert the three sample cards
for development, run `npm --prefix app/server run seed:business-requests`
against your local development database. The sample cafés are fictional. To
test receiving offers in the café UI, publish a request using your own café account.

See the [backend API reference](app/server/README.md#business-requests-and-offers)
for request bodies, role permissions, and the MongoDB integration test.

## Available commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the React Router development server with hot reload |
| `npm run lint` | Check the project with ESLint |
| `npm run typecheck` | Generate route types and run the TypeScript project build |
| `npm run build` | Type-check and create the React Router production build |
| `npm run preview` | Preview the client-side production build locally (run `npm run build` first) |

Before submitting a change, run:

```bash
npm run lint
npm run build
```

## Development-only mocked API authentication

The backend supports mock identities in `development` and `test` environments.
Mock authentication is intended only for protected API routes and is never
exposed through a public authentication endpoint.

Send these headers with a protected backend request:

```text
x-mock-user-id: producer-a
x-mock-role: producer
```

Supported roles are `producer`, `cafe`, and `admin`. You may use different
`x-mock-user-id` values to test multiple producer accounts and resource
ownership.

Optional headers:

```text
x-mock-email: producer-a@example.test
x-mock-name: Producer A
x-mock-profile-completed: true
x-mock-approval-status: approved
```

For example:

```bash
curl http://localhost:4000/api/v1/auth/me \
  -H "x-mock-user-id: producer-a" \
  -H "x-mock-role: producer"
```

The mock middleware populates the same `req.user` shape used by future JWT
authentication. Existing `requireRole(...)` middleware remains the role
authorization mechanism. Real Clerk authentication takes precedence whenever a
real Clerk identity is present.

Mock authentication is disabled in `production` and in every unrecognised
environment. Missing identities return `401`; invalid mock roles and invalid
optional values return `400` validation errors; role restrictions return `403`.

### Producer product data contract

The existing producer catalogue contract uses these product fields:

```text
name.en, name.ar
description.en, description.ar
category: sweets | bakery | savory | beverages
price: finite number greater than zero
quantity: integer greater than or equal to zero
availability: available | unavailable
```

The backend stores the owning producer as `producerId` in MongoDB and derives
it from the authenticated `req.user.id`. Clients must not send `producerId`,
`id`, `_id`, `createdAt`, `updatedAt`, or `__v`.

Availability is an operational sellability flag. A separate publication status
is not currently agreed or implemented; no draft/published enum or approval
field should be inferred until that contract is defined. Producer approval,
when agreed, must be enforced by authentication/profile/domain services rather
than by this data-model-only validation layer.

Partial updates accept only the product fields above. Each supplied field is
validated independently, omitted fields remain unchanged, and protected,
generated, and system-managed fields are rejected by the common validation
error response.

### Product API behavior

- `POST /api/v1/products` requires a mocked or real authenticated `producer`.
  Ownership is derived from `req.user.id`; client ownership fields are rejected.
- Product creation requires an approved Producer record linked to the authenticated User ID, even when creating an unavailable product.
- `GET /api/v1/products/:productId` uses MongoDB ObjectIds.
- Producers can retrieve their own products.
- Administrators can retrieve products.
- Anonymous users and cafés receive only available products from approved producers.
- Unavailable listings and foreign producer listings return `404`.
- `PATCH /api/v1/products/:productId` validates partial changes and returns
  `{ product }`. An unapproved producer cannot set or retain `available`
  listings.
- `DELETE /api/v1/products/:productId` is a hard delete and returns
  `{ deleted: true, id }`. No order product-reference model exists in the
  repository, so no order-reference integrity rule is currently implemented.

### Producer product API reference

Protected creation, update, and delete operations require producer authentication. Use the local User ObjectId of an approved Producer record for these development examples. The legacy mock approval header does not grant listing eligibility:

```text
x-mock-user-id: 507f1f77bcf86cd799439011
x-mock-role: producer
```

In development/test, use `x-mock-user-id` values to represent separate
producer accounts. Use `x-mock-role: cafe` or `x-mock-role: admin` for their
documented retrieval checks. Mock authentication is not enabled in production
or unknown environments.

Example creation request:

```http
POST /api/v1/products
Content-Type: application/json
x-mock-user-id: 507f1f77bcf86cd799439011
x-mock-role: producer

{
  "name": { "en": "Chocolate cookies", "ar": "كوكيز الشوكولاتة" },
  "description": { "en": "Box of 12", "ar": "علبة من ١٢" },
  "category": "sweets",
  "price": 20,
  "quantity": 48,
  "availability": "available"
}
```

Example creation response:

```json
{
  "product": {
    "id": "507f1f77bcf86cd799439012",
    "name": { "en": "Chocolate cookies", "ar": "كوكيز الشوكولاتة" },
    "description": { "en": "Box of 12", "ar": "علبة من ١٢" },
    "category": "sweets",
    "price": 20,
    "quantity": 48,
    "availability": "available",
    "createdAt": "2026-11-30T16:00:00.000Z",
    "updatedAt": "2026-11-30T16:00:00.000Z"
  }
}
```

Example partial update:

```http
PATCH /api/v1/products/507f1f77bcf86cd799439012
Content-Type: application/json
x-mock-user-id: 507f1f77bcf86cd799439011
x-mock-role: producer

{ "price": 25, "availability": "unavailable" }
```

The response shape is `{ "product": { ... } }`.

Example deletion response:

```json
{
  "deleted": true,
  "id": "507f1f77bcf86cd799439012"
}
```

Validation rules:

- Names require both `en` and `ar`, trimmed and limited to 80 characters.
- Descriptions are optional and limited to 2000 characters per language.
- Categories are `sweets`, `bakery`, `savory`, or `beverages`.
- Price must be finite and greater than zero.
- Quantity must be a nonnegative integer.
- Availability must be `available` or `unavailable`.
- Object IDs must be valid MongoDB ObjectIds.
- Product ownership, `id`, `_id`, `createdAt`, `updatedAt`, and `__v` are
  rejected in client request bodies.
- Partial updates reject empty objects and preserve omitted fields.

Visibility and ownership rules:

- Only producers may create, update, or hard-delete products.
- Ownership is derived from the authenticated `req.user.id`.
- A producer can retrieve only their own product by item ID.
- Administrators can retrieve products for moderation.
- Cafés and anonymous users can retrieve only available products from approved producers.
- Unavailable and foreign producer products return `404`.
- Approval comes from the persisted Producer record linked by its owner User ID.
- A separate publication/draft status is not yet agreed and is not implemented.

Common errors use:

```json
{
  "error": {
    "code": "CODE",
    "message": "Human-readable explanation",
    "details": null,
    "requestId": "request-id"
  }
}
```

### Product integration verification

Automated backend verification executed successfully:

- `npm test` in `app/server`: **29 tests passed**
- `npm run typecheck` in `app/server`: **passed**
- `git diff --check`: **passed**
- Repository `npm run lint`: **failed** on seven existing lint findings, not on
  product endpoint implementation. The findings are in shadcn showcase/UI
  exports, `use-mobile.ts`, and existing `_next` naming in
  `app/server/src/middleware/error-handler.ts`.

Remaining integration requirements:

- Replace the frontend localStorage product API with authenticated API calls
  and handle the `{ product }` and `{ deleted: true, id }` response shapes.
- Replace mock `p-*` frontend IDs with MongoDB ObjectIds.
- Add the agreed producer catalogue collection endpoint only if the team
  adopts one; it is not currently required by these item endpoints.
- Resolve or document order reference handling before deletion is used against
  real order records; no order product-reference model currently exists.

### Order reviews (F2.3)

The backend provides one overall review per order. A review
contains the café author, the order's product references, an overall 1–5
rating, an optional comment, and timestamps. Only the owning café can review a
completed order through `POST /api/v1/orders/:orderId/review`; see the
[backend order review contract](./app/server/README.md#order-reviews) for
request/response examples, paginated product review retrieval at
`GET /api/v1/products/:productId/reviews`, and PowerShell testing.

## Project structure

```text
src/
  components/
    ui/          # shadcn/ui components used by the app
    AppShell.tsx  # Shared page shell and language switch
  lib/           # Shared utilities
  pages/
    auth/        # Role selection, login, and registration screens
    supplier/    # Supplier workspace screens
  App.css        # Shared application page styles
  index.css      # Global styles and design tokens
app/
  root.tsx       # HTML document shell and direction provider
  routes.ts      # React Router route configuration
  routes/
    home.tsx     # Home route
    auth/        # Login and registration routes
    supplier/    # Supplier dashboard and product routes
react-router.config.ts
vite.config.ts
```

Routes are configured in `app/routes.ts`. Current routes are `/` (account type selection), `/login`, `/admin/login` (administrator sign-in UI; authentication is not connected), `/admin/users` (administrator user management with browser-local demo data), `/admin/chat` (administrator conversations with supplier and business users; unread conversations appear first, with conversations otherwise sorted by recent activity), `/admin/store-verification` (supplier and café application review), `/admin/store-verification/:userId` (café application details and submitted license documents), `/admin/customer-service` (customer request list), `/admin/customer-service/:requestId` (a unique detail page for each request), `/register/supplier`, `/register/cafe`, `/supplier/dashboard`, and `/supplier/products`. Café registration details and license documents, approvals, rejections, user-management changes, and customer-request statuses are stored in browser-local demo records. The latest customer-request status is visible in user management. Add a route module under `app/routes/` and register its URL in `app/routes.ts` when adding a page. SPA mode keeps language detection in the browser and serves the built client app for all routes.

## Working with shadcn/ui

This project uses shadcn/ui with Tailwind CSS v4 and the `@` alias for `src`. Add only the components you need:

```bash
npx shadcn@latest add button input
```

Use semantic theme classes such as `bg-primary` and `text-foreground` so components follow the shared theme. The primary brand color is configured in `src/index.css`.

## Contributing

1. Update your local `main` branch before starting work:

   ```bash
   git switch main
   git pull
   ```

2. Create a branch for your change:

   ```bash
   git switch -c feature/short-description
   ```

3. Make focused changes that match the existing React, TypeScript, and shadcn/ui patterns.
4. Run `npm run lint` and `npm run build`.
5. Commit your changes with a clear message and push your branch:

   ```bash
   git add <changed-files>
   git commit -m "Describe the change"
   git push -u origin feature/short-description
   ```

6. Open a pull request against `main`. Include a concise summary, screenshots for UI changes, and the checks you ran.
