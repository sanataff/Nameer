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
