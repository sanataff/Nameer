# Nameer

Nameer is a bilingual marketplace that connects cafés with local food producers. Cafés can discover suppliers, order products, publish custom requests, and track orders. Suppliers manage their catalogue, orders, and offers. Administrators review applications and monitor the platform.

The frontend is React + TypeScript with React Router (SPA mode), Vite, Tailwind CSS, and shadcn/ui. The backend is Express + MongoDB with Clerk authentication.

## Demo accounts

Use these accounts to sign in quickly during development:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@nameer.com` | `adminnameer` |
| Café | `cafe@nameer.com` | `cafenameer` |
| Supplier | `supplier@nameer.com` | `suppliernameer` |

> Use these accounts and passwords for a quick demo in production, or create your own accounts using your emails 

## Requirements

- Git
- Node.js (current LTS) and npm
- MongoDB (local or Atlas) for the backend

## Getting started

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/sanataff/Nameer.git
   cd Nameer
   npm ci
   npm --prefix app/server ci
   ```

2. Configure environment variables.

   Root `.env`:

   ```text
   VITE_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
   ```

   `app/server/.env`:

   ```text
   MONGODB_URI=your_mongodb_connection_string
   CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
   CLERK_SECRET_KEY=your_clerk_secret_key
   PORT=4000
   ```

3. Start MongoDB, then run the backend and frontend in separate terminals:

   ```bash
   npm --prefix app/server run dev
   npm run dev
   ```

4. Open the URL printed by Vite (usually `http://localhost:5173`).

The Vite dev server proxies API calls to `http://localhost:4000`.

## Available commands

### Frontend

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Type-check and create a production build |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Generate route types and run TypeScript |

### Backend

| Command | Description |
| --- | --- |
| `npm --prefix app/server run dev` | Start the API server |
| `npm --prefix app/server test` | Run backend tests |
| `npm --prefix app/server run typecheck` | Type-check the backend |
| `npm --prefix app/server run seed:catalog` | Seed sample catalogue data |
| `npm --prefix app/server run seed:business-requests` | Seed sample business requests |

Run `npm run lint` and `npm run build` before submitting changes.

## Project structure

```text
app/
  client/src/
    api/            # Typed API clients
    components/     # Shared UI and chat components
    hooks/          # Shared hooks
    locales/        # Arabic and English translations
    pages/
      admin/        # Admin screens
      auth/         # Login, onboarding, registration
      bussiness/    # Café/business screens
      supplier/     # Supplier screens
    i18n.ts         # i18next configuration
  routes/           # React Router route modules
  routes.ts         # Route configuration
  server/
    src/            # Express API, models, services, middleware
    README.md       # Backend API reference
```

## Main routes

| Area | Routes |
| --- | --- |
| Public / auth | `/`, `/login`, `/onboarding`, `/register/cafe`, `/register/supplier` |
| Business (café) | `/business`, `/business/home-page-cafes`, `/business/browse-products`, `/business/cart`, `/business/checkout`, `/business/order-confirmation`, `/business/orders`, `/business/requests`, `/business/chat`, `/business/account-settings`, `/business/propose-to-local-provider` |
| Supplier | `/supplier/dashboard`, `/supplier/products`, `/supplier/orders`, `/supplier/notifications`, `/supplier/chat`, `/supplier/settings` |
| Admin | `/admin/login`, `/admin`, `/admin/users`, `/admin/chat`, `/admin/store-verification`, `/admin/customer-service` |

## Language support

The UI supports Arabic (RTL) and English (LTR). Use the language switcher in the navbar; the choice is saved in the browser.

## Business request flow

1. A café publishes a request at `/business/requests`.
2. A supplier opens the request from `/supplier/dashboard` and submits an offer.
3. The café reviews the offers from the request page.

The flow is backed by MongoDB. A new database starts empty; run `npm --prefix app/server run seed:business-requests` to add sample requests.

## Backend API

The API is served under `/api/v1`. Public catalogue endpoints:

- `GET /api/v1/products`
- `GET /api/v1/producers`

Protected endpoints cover products, orders, reviews, business requests, notifications, dashboards, and verification. They require a valid Clerk session and a provisioned local account.

Product rules:

- Only producers can create, update, or delete products.
- Ownership comes from `req.user.id`; clients must not send `producerId`, `id`, or system fields.
- Creating a product requires an approved producer profile.
- Public results include only available products from approved producers.
- Product fields: localized `name` and `description`, `category`, `price`, `quantity`, and `availability`.

Order reviews: the owning café can submit one overall 1–5 review after an order is completed.

See [app/server/README.md](app/server/README.md) for the full endpoint reference, request/response examples, and error format.

## UI components

This project uses shadcn/ui with Tailwind CSS v4. Add only the components you need:

```bash
npx shadcn@latest add button input
```

Use semantic theme classes such as `bg-primary` and `text-foreground` so components follow the shared theme.

## Contributing

1. Update `main`:

   ```bash
   git switch main
   git pull
   ```

2. Create a branch:

   ```bash
   git switch -c feature/short-description
   ```

3. Make focused changes that follow the existing React, TypeScript, and shadcn/ui patterns.
4. Run `npm run lint` and `npm run build`.
5. Commit and push:

   ```bash
   git add <changed-files>
   git commit -m "Describe the change"
   git push -u origin feature/short-description
   ```

6. Open a pull request against `main` with a short summary, screenshots for UI changes, and the checks you ran.

## AI usage

If you use AI tools on this project, follow [AI_DOCUMENTATION_RULES.md](AI_DOCUMENTATION_RULES.md) and record each session in [AI_USAGE.md](AI_USAGE.md).
