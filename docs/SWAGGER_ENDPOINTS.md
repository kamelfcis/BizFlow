# Swagger endpoint test results

Date: 2026-12-06

This page links one result screenshot for every documented Swagger operation. Each image shows the operation summary and the HTTP response captured by the backend integration test against an isolated in-memory SQLite database. These are test-result snapshots, not production browser captures.

## Test scope

- **56/56** documented method/path operations were exercised; the test also checks that Swagger matches every backend route.
- **54** returned HTTP 200. Stripe Checkout returned HTTP 503 because no Stripe key is provided to the isolated test; Billing Portal returned HTTP 404 because its test user has no subscription. These are expected safe outcomes.
- Google Places and AI use demo or mocked responses. The webhook test uses a synthetic event and a test signing secret. No production database, account, paid API, checkout session, or payment was used.

## Individual endpoint screenshots

### System

| Method | Endpoint | Summary | Result | Screenshot |
| --- | --- | --- | --- | --- |
| GET | `/api/health` | System health | HTTP 200 | [View](screenshots/swagger-endpoints/001-get-api-health.png) |

### Billing

| Method | Endpoint | Summary | Result | Screenshot |
| --- | --- | --- | --- | --- |
| GET | `/api/plans` | Free and Premium plan details | HTTP 200 | [View](screenshots/swagger-endpoints/002-get-api-plans.png) |
| POST | `/api/billing/checkout` | Start Stripe Premium checkout | HTTP 503 (expected: Stripe unavailable in isolated run) | [View](screenshots/swagger-endpoints/054-post-api-billing-checkout.png) |
| POST | `/api/billing/portal` | Open Stripe customer billing portal | HTTP 404 (expected: no Stripe customer/subscription) | [View](screenshots/swagger-endpoints/055-post-api-billing-portal.png) |
| POST | `/api/billing/webhook` | Receive Stripe-signed webhook events | HTTP 200 | [View](screenshots/swagger-endpoints/056-post-api-billing-webhook.png) |

### Auth

| Method | Endpoint | Summary | Result | Screenshot |
| --- | --- | --- | --- | --- |
| POST | `/api/auth/register` | Create an entrepreneur account | HTTP 200 | [View](screenshots/swagger-endpoints/003-post-api-auth-register.png) |
| POST | `/api/auth/login` | Login and receive JWT | HTTP 200 | [View](screenshots/swagger-endpoints/004-post-api-auth-login.png) |
| GET | `/api/auth/me` | Current account and subscription plan | HTTP 200 | [View](screenshots/swagger-endpoints/005-get-api-auth-me.png) |

### Dashboard

| Method | Endpoint | Summary | Result | Screenshot |
| --- | --- | --- | --- | --- |
| GET | `/api/dashboard` | Overview of projects, tasks and finances | HTTP 200 | [View](screenshots/swagger-endpoints/006-get-api-dashboard.png) |
| GET | `/api/projects/{id}/operations-dashboard` | Get operations dashboard | HTTP 200 | [View](screenshots/swagger-endpoints/033-get-api-projects-id-operations-dashboard.png) |

### Projects

| Method | Endpoint | Summary | Result | Screenshot |
| --- | --- | --- | --- | --- |
| GET | `/api/projects` | List my projects | HTTP 200 | [View](screenshots/swagger-endpoints/007-get-api-projects.png) |
| POST | `/api/projects` | Create project (free plan: maximum 2) | HTTP 200 | [View](screenshots/swagger-endpoints/008-post-api-projects.png) |
| GET | `/api/projects/{id}` | Get project details | HTTP 200 | [View](screenshots/swagger-endpoints/009-get-api-projects-id.png) |
| PATCH | `/api/projects/{id}` | Update project | HTTP 200 | [View](screenshots/swagger-endpoints/010-patch-api-projects-id.png) |
| DELETE | `/api/projects/{id}` | Delete project | HTTP 200 | [View](screenshots/swagger-endpoints/011-delete-api-projects-id.png) |

### Tasks

| Method | Endpoint | Summary | Result | Screenshot |
| --- | --- | --- | --- | --- |
| GET | `/api/projects/{id}/tasks` | Get tasks for project | HTTP 200 | [View](screenshots/swagger-endpoints/012-get-api-projects-id-tasks.png) |
| POST | `/api/projects/{id}/tasks` | Create task | HTTP 200 | [View](screenshots/swagger-endpoints/013-post-api-projects-id-tasks.png) |
| PATCH | `/api/tasks/{id}` | Update task status/details | HTTP 200 | [View](screenshots/swagger-endpoints/014-patch-api-tasks-id.png) |
| DELETE | `/api/tasks/{id}` | Delete task | HTTP 200 | [View](screenshots/swagger-endpoints/015-delete-api-tasks-id.png) |

### Resources

| Method | Endpoint | Summary | Result | Screenshot |
| --- | --- | --- | --- | --- |
| GET | `/api/projects/{id}/resources` | List project resources | HTTP 200 | [View](screenshots/swagger-endpoints/016-get-api-projects-id-resources.png) |
| POST | `/api/projects/{id}/resources` | Create project resource | HTTP 200 | [View](screenshots/swagger-endpoints/017-post-api-projects-id-resources.png) |
| PATCH | `/api/resources/{id}` | Update resource | HTTP 200 | [View](screenshots/swagger-endpoints/018-patch-api-resources-id.png) |
| DELETE | `/api/resources/{id}` | Delete resource | HTTP 200 | [View](screenshots/swagger-endpoints/019-delete-api-resources-id.png) |

### Suppliers

| Method | Endpoint | Summary | Result | Screenshot |
| --- | --- | --- | --- | --- |
| GET | `/api/projects/{id}/suppliers` | List project suppliers | HTTP 200 | [View](screenshots/swagger-endpoints/020-get-api-projects-id-suppliers.png) |
| POST | `/api/projects/{id}/suppliers` | Create project supplier | HTTP 200 | [View](screenshots/swagger-endpoints/021-post-api-projects-id-suppliers.png) |
| PATCH | `/api/suppliers/{id}` | Update supplier | HTTP 200 | [View](screenshots/swagger-endpoints/022-patch-api-suppliers-id.png) |
| DELETE | `/api/suppliers/{id}` | Delete supplier | HTTP 200 | [View](screenshots/swagger-endpoints/023-delete-api-suppliers-id.png) |

### Inventory

| Method | Endpoint | Summary | Result | Screenshot |
| --- | --- | --- | --- | --- |
| GET | `/api/projects/{id}/products` | List products | HTTP 200 | [View](screenshots/swagger-endpoints/024-get-api-projects-id-products.png) |
| POST | `/api/projects/{id}/products` | Create product | HTTP 200 | [View](screenshots/swagger-endpoints/025-post-api-projects-id-products.png) |
| PATCH | `/api/products/{id}` | Update product | HTTP 200 | [View](screenshots/swagger-endpoints/026-patch-api-products-id.png) |
| DELETE | `/api/products/{id}` | Delete product | HTTP 200 | [View](screenshots/swagger-endpoints/027-delete-api-products-id.png) |
| POST | `/api/products/{id}/inventory` | Record inventory movement | HTTP 200 | [View](screenshots/swagger-endpoints/028-post-api-products-id-inventory.png) |
| GET | `/api/projects/{id}/inventory-summary` | Get inventory summary | HTTP 200 | [View](screenshots/swagger-endpoints/029-get-api-projects-id-inventory-summary.png) |
| GET | `/api/projects/{id}/inventory-movements` | List inventory movements | HTTP 200 | [View](screenshots/swagger-endpoints/030-get-api-projects-id-inventory-movements.png) |

### Sales

| Method | Endpoint | Summary | Result | Screenshot |
| --- | --- | --- | --- | --- |
| GET | `/api/projects/{id}/sales` | List project sales | HTTP 200 | [View](screenshots/swagger-endpoints/031-get-api-projects-id-sales.png) |
| POST | `/api/projects/{id}/sales` | Record a sale | HTTP 200 | [View](screenshots/swagger-endpoints/032-post-api-projects-id-sales.png) |

### Retail

| Method | Endpoint | Summary | Result | Screenshot |
| --- | --- | --- | --- | --- |
| GET | `/api/projects/{id}/categories` | List project product categories | HTTP 200 | [View](screenshots/swagger-endpoints/034-get-api-projects-id-categories.png) |
| POST | `/api/projects/{id}/categories` | Create project product category | HTTP 200 | [View](screenshots/swagger-endpoints/035-post-api-projects-id-categories.png) |
| PATCH | `/api/categories/{id}` | Rename product category | HTTP 200 | [View](screenshots/swagger-endpoints/036-patch-api-categories-id.png) |
| DELETE | `/api/categories/{id}` | Delete unused product category | HTTP 200 | [View](screenshots/swagger-endpoints/037-delete-api-categories-id.png) |

### Financial

| Method | Endpoint | Summary | Result | Screenshot |
| --- | --- | --- | --- | --- |
| GET | `/api/projects/{id}/financial` | List project income and expenses | HTTP 200 | [View](screenshots/swagger-endpoints/038-get-api-projects-id-financial.png) |
| POST | `/api/projects/{id}/financial` | Create financial record | HTTP 200 | [View](screenshots/swagger-endpoints/039-post-api-projects-id-financial.png) |
| PATCH | `/api/financial/{id}` | Update financial record | HTTP 200 | [View](screenshots/swagger-endpoints/040-patch-api-financial-id.png) |
| DELETE | `/api/financial/{id}` | Delete financial record | HTTP 200 | [View](screenshots/swagger-endpoints/041-delete-api-financial-id.png) |

### Market

| Method | Endpoint | Summary | Result | Screenshot |
| --- | --- | --- | --- | --- |
| GET | `/api/locations/resolve` | Resolve typed area to map coordinates | HTTP 200 | [View](screenshots/swagger-endpoints/042-get-api-locations-resolve.png) |
| GET | `/api/places/search` | Search nearby businesses via Google Places (or labeled demo) | HTTP 200 | [View](screenshots/swagger-endpoints/043-get-api-places-search.png) |
| GET | `/api/places/{id}` | Read place details and available Google reviews | HTTP 200 | [View](screenshots/swagger-endpoints/044-get-api-places-id.png) |
| POST | `/api/projects/{id}/analyze` | Analyze current market for the project | HTTP 200 | [View](screenshots/swagger-endpoints/045-post-api-projects-id-analyze.png) |
| GET | `/api/projects/{id}/analysis` | Get latest saved business analysis | HTTP 200 | [View](screenshots/swagger-endpoints/046-get-api-projects-id-analysis.png) |
| POST | `/api/projects/{id}/customer-analytics` | Analyze competitor customer reviews | HTTP 200 | [View](screenshots/swagger-endpoints/047-post-api-projects-id-customer-analytics.png) |
| GET | `/api/projects/{id}/customer-analytics` | Get saved customer analytics | HTTP 200 | [View](screenshots/swagger-endpoints/048-get-api-projects-id-customer-analytics.png) |
| GET | `/api/rent-samples` | Illustrative rent sample reference data | HTTP 200 | [View](screenshots/swagger-endpoints/049-get-api-rent-samples.png) |

### Assistant

| Method | Endpoint | Summary | Result | Screenshot |
| --- | --- | --- | --- | --- |
| GET | `/api/chat` | Get AI conversation history | HTTP 200 | [View](screenshots/swagger-endpoints/050-get-api-chat.png) |
| POST | `/api/chat` | Ask Gemini/OpenAI assistant (or labeled demo) | HTTP 200 | [View](screenshots/swagger-endpoints/051-post-api-chat.png) |

### Notifications

| Method | Endpoint | Summary | Result | Screenshot |
| --- | --- | --- | --- | --- |
| GET | `/api/notifications` | List user notifications | HTTP 200 | [View](screenshots/swagger-endpoints/052-get-api-notifications.png) |
| PATCH | `/api/notifications/{id}` | Mark notification read | HTTP 200 | [View](screenshots/swagger-endpoints/053-patch-api-notifications-id.png) |
