# BizFlow — تشغيل مشروع التخرج على Windows

المشروع معمول بـ **React + Vite + Tailwind CSS** للـFrontend، و **Node.js built-in HTTP** للـBackend، و **SQLite** للـDatabase. مفيش Express أو MySQL أو Redis؛ الهدف إن الطلبة يفهموا الكود بسهولة.

## التشغيل لأول مرة

1. نزّل **Node.js 22.13 أو أحدث** وثبّت npm.
2. فك الضغط عن المشروع وافتحه في VS Code.
3. افتح Terminal داخل فولدر المشروع الرئيسي، وشغّل:

```powershell
copy server\.env.example server\.env
copy client\.env.example client\.env
npm install
npm run dev
```

4. افتح البرنامج: **http://localhost:5173**
5. افتح Swagger للـBackend: **http://localhost:5050/swagger**
6. افتح التوثيق الخام: **http://localhost:5050/api/openapi.json**
7. لتشغيل اختبارات الـAPI: `npm test`

أول مرة الـBackend يشتغل هيعمل قاعدة بيانات SQLite لوحده في `server/data/baseflow.sqlite`.

## خطوات التجربة من غير API Keys

- ادخل على صفحة Plans، اختار Free، وسجّل Account جديد.
- ادخل Create New Business، واكتب `Urban Brew Café`، واختر `Coffee Shop`.
- اختار `Nasr City, Cairo`، واضبط Radius على 2 km، بعد كده الميزانية مثلًا `500000`.
- اعمل **Create Project & Analyze**؛ هيظهر Demo analysis واضح إنه **بيانات مثال مش Google حقيقي**.
- روح Dashboard، Tasks (Kanban)، Financial، Resources، AI Assistant.
- Free يسمح بإنشاء مشروعين فقط؛ Premium يعتمد على Stripe Webhook موثّق.

## لو عايز البيانات الحقيقية

- **Google Places API (New)**: حط مفتاح Google Places في `server/.env` تحت `GOOGLE_PLACES_API_KEY`.
- **Google Maps**: حط مفتاح Maps JavaScript API منفصل في `client/.env` تحت `VITE_GOOGLE_MAPS_BROWSER_KEY`، وحدد له HTTP Referrer restrictions.
- **Gemini**: حط `GEMINI_API_KEY` في `server/.env` وخلي `AI_PROVIDER=gemini`.
- **OpenAI** بدل Gemini: خلي `AI_PROVIDER=openai` وحط `OPENAI_API_KEY` في `server/.env`.
- **Stripe Premium**: حط `STRIPE_SECRET_KEY` و`STRIPE_PREMIUM_PRICE_ID` و`STRIPE_WEBHOOK_SECRET`، وجرّبه بـTest Mode الأول.

**مهم:** مش هتحط أي مفتاح سري في React أو ترفعه GitHub. ملف `.env` متجاهل في `.gitignore`.

## الداتا والنتائج

لما Keys مش متوصلة هتلاقي Demo موضح ده صراحة. عدد المنافسين في Google Places هو عدد **نتائج البحث اللي ظهرت** مش كل المنافسين في المنطقة، وGoogle reviews المتاحة ممكن تكون قليلة. أسعار الإيجارات في نسخة التخرج بيانات تعليمية تقريبية وليست إعلانات متحقَّق منها. الـAI recommendations للمساعدة في القرار، مش ضمان نجاح.

## ملفات مهمة للطلبة

- `server/src/server.js`: كل الـREST Endpoints والـHTTP Router.
- `server/src/db.js`: جداول SQLite والعلاقات.
- `server/src/swagger.js`: Swagger OpenAPI.
- `server/src/integrations.js`: ربط Google Places وGemini/OpenAI.
- `server/tests/api.test.js`: اختبارات HTTP على DB مؤقتة.
- `client/src/pages/Wizard.jsx`: الأربع خطوات لإنشاء مشروع.
- `client/src/pages/MarketPages.jsx`: تقرير السوق والمنافسين وAI insights.
- `client/src/pages/Management.jsx`: Tasks + Finance + Resources.
- `client/src/pages/Dashboard.jsx`: CRM Dashboard.
- `client/src/pages/UtilityPages.jsx`: Plans + Chat + Notifications + Settings.

الشرح الكامل خطوة بخطوة باللغة الإنجليزية موجود في `README.md`، ومعاه `docs/ARCHITECTURE.md` و `docs/USER_JOURNEY.md`.
