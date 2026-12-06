# Example: Ahmed opens a coffee shop in Nasr City

| Screen | User action | Backend/API | Visible result |
|---|---|---|---|
| Pricing | Select Free or Premium | `GET /api/plans` | 2 free projects or unlimited Premium projects |
| Register | Create account | `POST /api/auth/register` | JWT, secure account and empty dashboard |
| Step 1 — Details | Name `Urban Brew Café`, category `Coffee Shop` | Client form | Validated business information |
| Step 2 — Location | Choose Nasr City and 2 km radius | `/api/locations/resolve` and `/api/places/search` | Map, competitor cards, ratings, selected proposed location |
| Step 3 — Budget | Enter `500,000 EGP` | Client form | Sample cost allocation (NOT actual quotes) |
| Step 4 — Analyze | Click Create & Analyze | `POST /api/projects`, `/api/projects/:id/analyze` | Saved project + Market Report |
| Market Report | Compare returned businesses | `/api/projects/:id/analysis` | Score, estimated rent sample, cautions |
| Competitors | Click a business | `GET /api/places/:id` | Available reviews, rating and Google Maps link |
| AI Insights | Read recommendations | Saved market analysis | Strengths, weaknesses, opportunities, risks |
| Project CRM | Add tasks, resources, expenses | `/api/tasks`, `/api/resources`, `/api/financial` | Progress, income, expense and project status |
| AI Assistant | Ask about next steps | `POST /api/chat` | Contextual advice or labeled demo answer |

**Sample values are for demonstration only**. The diagram's count is the number of Google search results returned, not an official count of all local competitors. The opportunity score is not an exact predicted success rate.
