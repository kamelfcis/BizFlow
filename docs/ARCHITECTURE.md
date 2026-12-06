# BizFlow Architecture (graduation-project MVP)

No microservices, queues, Redis or Express. All server code runs inside one simple Node.js process.

```mermaid
flowchart TD
  U["Entrepreneur\nBrowser / Mobile"] --> FE["React + Vite\nTailwind UI · Wizard · CRM"]
  FE -->|"HTTPS / REST JSON"| API["Node.js native HTTP API\nJWT · Validation · Swagger"]
  API <--> DB[("SQLite\nUsers / Projects / Tasks\nResources / Finance / Market Reports\nChats / Notifications")]
  API -->|"Nearby business search + details"| PL["Google Places API (New)"]
  API -->|"Market advice / chat"| AI["Gemini or OpenAI (optional)"]
  API -->|"Subscription checkout + webhook"| ST["Stripe (optional)"]
  FE -->|"Map tiles and markers"| MAP["Google Maps JS (optional)"]
  API --> DEMO["Clearly labeled demo data fallback"]
  API -->|"Market report + CRM data"| FE
  classDef client fill:#07264b,color:#effaff,stroke:#08afff,stroke-width:2px
  classDef server fill:#06382d,color:#ecfff4,stroke:#0cd3ae,stroke-width:2px
  classDef data fill:#391b50,color:#fff,stroke:#c65aff,stroke-width:2px
  classDef external fill:#392711,color:#fff,stroke:#f9a13e,stroke-width:2px
  class U,FE,MAP client
  class API,DEMO server
  class DB data
  class PL,AI,ST external
```

## Flow in plain English

1. The user registers or logs in on React. The backend authenticates with a signed JWT.
2. A Free account can create 2 projects. Only Stripe-verified Premium subscribers can create unlimited projects.
3. The user enters business details, area and budget. Node stores the project in SQLite.
4. Node retrieves nearby competitors from Google Places, available reviews from limited Place Details calls and optional AI advice. If keys are not configured, demonstrative results are clearly labeled.
5. The Market Report includes returned competitor count, average rating, available reviews, illustrative rent sample and opportunity heuristic.
6. The user opens the CRM to manage tasks, resource estimates, real expenses, recorded income, alerts and chat.
7. The SQLite database keeps project data; the backend always checks that a user owns each project before access.
