# BizFlow — AI-Assisted Business Planning & Project CRM

**Graduation-project full-stack MVP · React + Tailwind CSS + Node.js (native HTTP) + SQLite**

BizFlow follows the supplied dark-mode wireframes. An entrepreneur chooses a **Free** or **Premium** plan, creates a business idea, selects a location and budget, reviews nearby businesses, and then manages the project using a dashboard, Kanban board, resources, finances and an AI assistant.

> **Branding:** User-facing copy uses **BizFlow**. Internal package and workspace names may still say `baseflow` (for example npm package `baseflow` / `baseflow-client`). Replace `client/public/logo.svg` when the final logo is shared.

**For a shorter Egyptian-Arabic quick start, see [`README_AR.md`](README_AR.md).**

## 1. Requirements

- Windows 11 / macOS / Linux; Node.js **22.13+** (recommended Node 22 LTS or a supported newer version) and npm.
- Internet access for `npm install`; optional paid external services require their own Google, AI and Stripe credentials.
- **NO MySQL** and **NO Express** in this implementation. Local development uses `node:http` plus `node:sqlite`; the Vercel deployment uses Turso/libSQL for persistent data.

## 2. Easy startup — Windows PowerShell or CMD

```powershell
# Run these commands from the BizFlow project folder.
copy server\.env.example server\.env
copy client\.env.example client\.env
npm install
npm run dev
```

Open:

| Service | Address |
| --- | --- |
| React application | **http://localhost:5173** |
| Swagger UI | **http://localhost:5050/swagger** |
| OpenAPI JSON | **http://localhost:5050/api/openapi.json** |
| Health check | **http://localhost:5050/api/health** |

**First test without any paid keys:** create a user via the React Register screen, select the Free plan, create your first project, and press **Create Project & Analyze**. When Google/AI keys are missing, the application shows **clearly labeled illustrative demo business data**, **illustrative rent samples** and **rule-based chat responses**. They are **not** real Google results and are not intended for investment decisions.

### Run backend or frontend separately

```powershell
npm run server
npm run dev --workspace client
```

For a React production build: `npm run build`. For test runs: `npm test`.
Implementation screenshots and current verification evidence are documented in [docs/SCREENSHOTS.md](docs/SCREENSHOTS.md).
The complete Swagger route catalog and per-operation test screenshots are in [docs/SWAGGER_ENDPOINTS.md](docs/SWAGGER_ENDPOINTS.md).

## Deploy to Vercel

The repository is configured to build the React client and serve the Node API from Vercel Functions. The production API uses Turso/libSQL so user data persists across serverless instances; local development continues to use SQLite.

1. Create a Turso database named `bizflow` and generate a database URL and auth token.
2. Import the GitHub repository into Vercel with the repository root as the project root.
3. Add these values in **Vercel Project Settings → Environment Variables** for Production (and Preview if needed):
   - `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` from Turso
   - `JWT_SECRET`: a randomly generated secret with at least 32 characters
   - `CLIENT_URL`: the public BizFlow Vercel URL (needed for Stripe redirects)
4. Add optional server integrations (`GEMINI_API_KEY`, `GOOGLE_PLACES_API_KEY`, and Stripe keys) in Vercel when needed. Do not use `VITE_` for server secrets.
5. Redeploy. The API initializes the Turso schema automatically; the frontend calls `/api` on the same Vercel deployment, so `VITE_API_URL` can remain unset.

Keep all real `.env` files and tokens out of GitHub. The repository ignores `.env*` files while allowing the placeholder `.env.example` files.

### SQLite database location

`server/data/baseflow.sqlite` (automatically created; ignored by Git). Configure a different absolute or relative path in `server/.env` using `DB_PATH`. SQLite requires no server or database account.

## 3. Environment variables

Server: `server/.env` (COPY from `server/.env.example`)

| Key | Required | Explanation |
| --- | --- | --- |
| `PORT=5050` | No | API/Swagger port |
| `HOST=127.0.0.1` | No | Development bind address |
| `JWT_SECRET` | **Yes before deployment** | At least 32 random characters; used to sign login tokens |
| `DB_PATH` | No | SQLite path |
| `CLIENT_URL=http://localhost:5173` | No | Allowed local browser origin and Stripe return URL |
| `GOOGLE_PLACES_API_KEY` | Optional | Server-side key for **Places API (New)**, Search and Place Details |
| `GEMINI_API_KEY` | Optional | Server-side key for Gemini AI |
| `GEMINI_MODEL` | Optional | Configurable model name, default `gemini-2.5-flash` |
| `AI_PROVIDER=gemini` | Optional | `gemini`, `openai`, or `demo`; no secret means demo advice |
| `OPENAI_API_KEY` | Optional | Server-side OpenAI key if `AI_PROVIDER=openai` |
| `STRIPE_SECRET_KEY` | Optional | `sk_test_...` or live secret on the backend only |
| `STRIPE_PREMIUM_PRICE_ID` | Optional | Recurring Stripe Price ID, e.g. `price_...` |
| `STRIPE_WEBHOOK_SECRET` | Optional | Stripe webhook signature secret `whsec_...` |

Frontend: `client/.env` (COPY from `client/.env.example`)

| Key | Required | Explanation |
| --- | --- | --- |
| `VITE_GOOGLE_MAPS_BROWSER_KEY` | Optional | A **separate browser-restricted key** enabled for Maps JavaScript API |
| `VITE_API_URL` | No | Empty = use Vite `/api` proxy to localhost:5050 |

**Never paste your secret Gemini, Places Server, Stripe, or OpenAI key into React source or `VITE_...` variables.** The Maps JavaScript browser key is intentionally public and should be limited by HTTP referrer and API restriction. The server key should be restricted as appropriate for its deployment.

## 4. Google Maps, Places and available reviews

1. In **Google Cloud Console**, create/select a project and enable billing (the APIs may incur charges).
2. Enable **Places API (New)** and **Maps JavaScript API**.
3. Create **two distinct API keys**: one for backend Places (restrict to Places API and the server's deployment identity/IP as appropriate), another for Maps JavaScript (restrict to Maps JS API and your site's HTTP referrers).
4. Paste backend key into `server/.env` as `GOOGLE_PLACES_API_KEY`.
5. Paste browser key into `client/.env` as `VITE_GOOGLE_MAPS_BROWSER_KEY`.
6. Restart the dev process after editing `.env` files.

A location typed in the wizard is resolved through Google Places Text Search (or a clearly labeled approximate Cairo-area demo lookup). Then the backend searches nearby businesses using **Places Text Search (New)**; the dashboard shows the **number of returned results**, not the total number of registered competitors in a region. Market analysis initially requests **available** reviews from the first **three** results. Customer Analytics lets you select any three returned businesses and requests Place Details for those not already cached. Google normally returns **up to five** reviews per place, but review text may be absent even when a business has ratings. Analytics only uses review text actually returned by Google; it cannot retrieve the complete review history. The UI includes a link to Google Maps for real listings.

**Google API billing, terms and attribution:** Places results and reviews are governed by Google's data and display rules. Verify the current rules before a public launch, especially caching/retaining place data and use of reviews. The demo screenshots' business names and ratings are illustrative, not verified live records.

## 5. Choose the AI service

### Gemini (Google AI Studio)

```dotenv
AI_PROVIDER=gemini
GEMINI_API_KEY=your_private_key
GEMINI_MODEL=gemini-2.5-flash
```

### OpenAI / ChatGPT models (alternative)

```dotenv
AI_PROVIDER=openai
OPENAI_API_KEY=your_private_key
OPENAI_MODEL=gpt-4.1-mini
```

The backend asks the provider for beginner-friendly business advice and structured market observations. It also has a **working no-key demo mode** so the project can be presented to the graduation panel without paid subscriptions. **AI advice and scores are not success guarantees.**

## 6. Stripe subscriptions — TEST mode first

1. Open Stripe Dashboard and switch to **Test Mode**.
2. Create a Product (for example, `BizFlow Premium`) with a **recurring** monthly or yearly Price; copy `price_...` into `STRIPE_PREMIUM_PRICE_ID`.
3. Copy the **test secret** into `STRIPE_SECRET_KEY`. Do not add this value to `client/.env`.
4. Install **Stripe CLI** (optional but convenient locally), sign in with `stripe login`, then forward events:

   ```powershell
   stripe listen --forward-to http://localhost:5050/api/billing/webhook
   ```

5. Copy the printed `whsec_...` webhook secret into `STRIPE_WEBHOOK_SECRET`. Restart the backend.
6. Register a user, visit `/pricing`, and click **Upgrade with Stripe**; complete checkout with a Stripe **test card**. On return, BizFlow verifies the Checkout Session directly with Stripe and updates the account to Premium; the signed webhook also handles subscription lifecycle updates.
7. If confirmation is pending, keep the Stripe CLI listener running and retry from the return page. Use **Manage Stripe Billing** in Settings to access the customer portal once a customer record exists.

For a public deployment, configure a permanent Stripe webhook endpoint in the Stripe Dashboard and a different production secret. **Do not mark users as premium based only on a checkout success redirect.**

## 7. User journey

1. **Landing page → Plans**: choose Free (2 projects) or Premium (unlimited, Stripe checkout).
2. **Register / Login**: email and password; the backend hashes passwords and issues a JWT.
3. **Business Wizard — Details**: enter business name, category, description, business type and size.
4. **Location**: type an area, change search radius, choose a map location and view nearby businesses.
5. **Budget**: enter starting budget and opening date; see illustrative startup allocations and sample rent data.
6. **Review & Analyze**: save the project in SQLite, search places and receive a transparently labeled market report.
7. **Market Analysis**: view nearby places on the map, names, ratings, Google links and available reviews; see limitations and scores.
8. **AI Insights**: read strengths, weaknesses, opportunities and practical recommendations.
9. **Project CRM / Dashboard**: view all projects, edit status, organize tasks (Kanban), add resources, track expenses and income.
10. **AI Assistant & Notifications**: ask project-related questions and receive system activity or budget alerts.

## 8. API & Swagger

Swagger UI: **http://localhost:5050/swagger**. The API docs are also exposed as OpenAPI 3.0 JSON at `/api/openapi.json`.

To try authenticated endpoints in Swagger:

1. Open **POST `/api/auth/register`**, execute with `name`, `email`, `password`.
2. Copy `token` from the response.
3. Click **Authorize** at the top of Swagger and paste the JWT (without the word `Bearer` if the UI adds it automatically).
4. Test projects, tasks, resources, finances, maps, analysis and chat from Swagger.

Main endpoints (see Swagger for complete list):

- Auth: `/api/auth/register`, `/api/auth/login`, `/api/auth/me`
- Plans & billing: `/api/plans`, `/api/billing/checkout`, `/api/billing/portal`, `/api/billing/webhook`
- Projects & dashboard: `/api/projects`, `/api/projects/:id`, `/api/dashboard`
- Tasks, resources, finance: `/api/projects/:id/tasks`, `/api/projects/:id/resources`, `/api/projects/:id/financial` plus individual `/api/tasks/:id`, `/api/resources/:id`, `/api/financial/:id`
- Market: `/api/locations/resolve`, `/api/places/search`, `/api/places/:id`, `/api/projects/:id/analyze`, `/api/projects/:id/analysis`
- AI: `/api/chat`
- Notifications: `/api/notifications`, `/api/notifications/:id`

## 9. Testing

```powershell
npm test
```

The automated suite starts a real Node HTTP server backed by **in-memory SQLite**, sends actual HTTP calls and checks authentication, ownership, free-plan limits, Premium activation via a **locally generated correctly signed webhook**, invalid webhook signatures, project/task/resource/financial CRUD, dashboard, demo Places/AI, notifications, and OpenAPI availability. **Real** Stripe charging, Google searches/reviews and Gemini/OpenAI responses require your own live/test credentials and cannot be validated by the local no-key suite.

`npm run build` verifies React/Vite syntax and packaging **after** installing frontend dependencies. Tests avoid making paid external requests.

## 10. Project folder structure

```text
Baseflow_React_Node_SQLite/
├─ client/
│  ├─ src/
│  │  ├─ main.jsx                  # Routes and protected workspace
│  │  ├─ pages/
│  │  │  ├─ AuthPages.jsx          # Register/Login
│  │  │  ├─ Wizard.jsx             # 4-step business wizard
│  │  │  ├─ MarketPages.jsx        # Market, competitors and reviews, AI insights
│  │  │  ├─ Dashboard.jsx          # Dashboard, Projects, Project details
│  │  │  ├─ Management.jsx         # Kanban, Financial and Resources
│  │  │  └─ UtilityPages.jsx       # Pricing, assistant, settings, notifications
│  │  ├─ components/              # Layout, map, reusable controls
│  │  ├─ context/                 # Authentication state
│  │  ├─ lib/                     # API client
│  │  └─ index.css                # Tailwind + design tokens
│  ├─ public/                     # Placeholder brand logo and illustrations
│  └─ .env.example
├─ server/
│  ├─ src/
│  │  ├─ index.js                 # Server entry point
│  │  ├─ server.js                # Node HTTP router / REST endpoints
│  │  ├─ db.js                    # SQLite schema and demo rent samples
│  │  ├─ auth.js                  # Password hashing and JWT
│  │  ├─ integrations.js          # Google Places, Gemini, OpenAI
│  │  ├─ demo.js                  # Clearly labeled simulated entries
│  │  └─ swagger.js               # OpenAPI spec and Swagger UI
│  ├─ tests/api.test.js           # Real HTTP integration tests
│  └─ .env.example
├─ docs/design-references/       # User-provided screen designs (reference only)
├─ scripts/start-dev.js
└─ package.json
```

## 11. Scope and honest limitations

- **Completed locally (source code):** full backend REST API, SQLite schema, registration/login, plan-limit checks, Stripe Checkout/webhook integration, Google Places and AI connectors, React pages/workflow, dashboards, Kanban, financial records, resource tracking, Swagger, README and automated backend integration test.
- **Requires credentials:** real Google Maps map tiles, live competitors, available reviews, Gemini/OpenAI responses and Stripe subscriptions. Without keys, the app explicitly identifies demonstration data.
- **Not part of the graduation MVP:** real-estate listing aggregation, verified real-time commercial rental estimates, business success probabilities, complex multi-tenant team roles, background workers, online/offline sync, dynamic payments marketplace or mobile applications.
- **Development security:** the JWT token is stored in browser localStorage for this small educational MVP. For a production financial application, consider stronger session controls, CSRF controls, audit logs and formal security review.
- **Images:** design-reference images are concept art, not evidence of live integrations.

### Helpful official documentation

- Google Places API (New): https://developers.google.com/maps/documentation/places/web-service/overview
- Google Maps JavaScript API: https://developers.google.com/maps/documentation/javascript/overview
- Gemini API: https://ai.google.dev/gemini-api/docs
- Stripe Checkout: https://docs.stripe.com/checkout/quickstart
- Stripe webhooks: https://docs.stripe.com/webhooks
- Node.js built-in SQLite: https://nodejs.org/api/sqlite.html
