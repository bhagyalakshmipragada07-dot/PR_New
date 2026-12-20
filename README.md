# MultiMart – Multi-Business Management App

One Android app where many businesses (clothing, grocery, electronics, beauty, …) run their own shop, and customers browse and order from all of them.

**One app → one Super Admin → many Business Admins → many Customers.** Each business sees and manages only its own data.

| Layer | Technology |
|-------|------------|
| Mobile app | Angular 22 + Ionic 9 + Capacitor 9 (Android/iOS, also runs in a browser) |
| Back end | ASP.NET Core (.NET 10) minimal APIs, EF Core 10 |
| Database | PostgreSQL (SQLite is used for automated tests) |
| Auth | JWT access tokens (30 min) + rotating refresh tokens (14 days), role-based access |

```
PR_New/
├── backend/
│   ├── MultiMart.Api/          # REST API
│   │   ├── Domain/             # Entities (users, businesses, products, orders, …)
│   │   ├── Data/               # DbContext, migrations, seeding
│   │   ├── Endpoints/          # Auth, Catalog, Customer, Business Admin, Super Admin
│   │   ├── Infrastructure/     # JWT, tenant isolation, validation, audit log
│   │   └── Services/           # Order placement / status changes, image storage
│   └── MultiMart.Api.Tests/    # Integration tests (security + order flow)
└── mobile-app/                 # Ionic Angular app
    └── src/app/
        ├── auth/               # Login, customer registration, business registration
        ├── customer/           # Home, shop, product, cart, checkout, orders, profile
        ├── admin/              # Business Admin: dashboard, products, orders, customers, reports…
        ├── superadmin/         # Super Admin: dashboard, businesses, users, settings, audit logs
        ├── core/               # Auth service, interceptor, guards, API types
        └── shared/             # Account and category-list components
```

## Roles

| Role | Can do |
|------|--------|
| **Super Admin** | Platform dashboard; approve / reject / suspend / re-activate businesses; create businesses with admin accounts; suspend users; manage business types; view audit logs |
| **Business Admin** | Dashboard (sales, orders, customers, best sellers, low stock); products with photos, prices and stock; product categories; order processing; customers; sales reports; business profile |
| **Customer** | Browse and search shops and products; cart (one per shop); checkout with Cash on Delivery; track and cancel orders; review delivered products; manage addresses |

**Business onboarding:** a business registers in the app → status *Pending* → the Super Admin approves → the business can sell. Until then its admin only sees a status screen and the business is hidden from customers.

**Order statuses:** Pending → Confirmed → Processing → Shipped → Delivered (or Cancelled before shipping). Cancelling puts stock back; delivering marks the Cash-on-Delivery payment as paid.

## Security

- **Tenant isolation:** the business is always taken from the signed-in admin's account on the server, never from a business id sent by the app. Every admin query filters by it; tests verify Admin A cannot read or change Business B's data.
- Passwords hashed with ASP.NET Core Identity's hasher; refresh tokens stored only as SHA-256 hashes and rotated on use.
- Suspending a user or business takes effect on the next request, and the user's refresh tokens are revoked.
- Rate limiting on sign-in endpoints, input validation on every request body, and uploads are checked by file content (JPEG/PNG/WebP, max 5 MB).
- Orders are created in a database transaction with a conditional stock update, so stock can't go negative or be sold twice.
- Important actions are written to an audit log.

## Run it locally

### Prerequisites
- [.NET 10 SDK](https://dotnet.microsoft.com/download), [Node.js](https://nodejs.org/) LTS, PostgreSQL 15+

### 1. Database
Create a database and user (in `psql` as the `postgres` superuser):
```sql
CREATE USER multimart WITH PASSWORD 'choose-a-password';
CREATE DATABASE multimart OWNER multimart;
```

### 2. Back end
```bash
cd backend/MultiMart.Api
dotnet user-secrets set "ConnectionStrings:Default" "Host=localhost;Port=5432;Database=multimart;Username=multimart;Password=choose-a-password"
dotnet run
```
The API listens on http://localhost:5125. On start it applies migrations and, in Development, seeds demo data.

Run the tests (no database needed – they use SQLite):
```bash
cd backend
dotnet test
```

### 3. Mobile app (in a browser)
```bash
cd mobile-app
npm install
npm start
```
Open http://localhost:4200. Use the browser's device toolbar (F12 → Ctrl+Shift+M) for a phone-sized view.

### Demo accounts (Development only)
All use the password `Demo@12345`. On the login screen, tap a chip to sign in.

| Email | Role |
|-------|------|
| superadmin@demo.multimart | Super Admin |
| clothing@demo.multimart | Business Admin – Trendy Threads |
| grocery@demo.multimart | Business Admin – Fresh Basket |
| beauty@demo.multimart | Business Admin – Glow Beauty (pending approval) |
| customer@demo.multimart | Customer |

### 4. Android
```bash
cd mobile-app
npm run build
npx cap add android
npx cap sync
npx cap open android
```
In the Android emulator, `localhost` is the emulator itself: set `apiUrl` in `src/environments/environment.prod.ts` to `http://10.0.2.2:5125/api` (or your PC's LAN IP for a real phone) and add that origin to `Cors:Origins`.

## Production configuration

Set these as environment variables or secrets, never in `appsettings.json`:

| Setting | Purpose |
|---------|---------|
| `ConnectionStrings__Default` | PostgreSQL connection string |
| `Jwt__Key` | Random signing key, at least 32 characters |
| `Cors__Origins__0`, `__1`, … | Allowed app origins |
| `Seed__SuperAdminEmail`, `Seed__SuperAdminPassword` | Creates the first Super Admin on first start |

## API overview

| Area | Endpoints |
|------|-----------|
| Auth | `POST /api/auth/login`, `/register`, `/register-business`, `/refresh`, `/logout`, `/change-password`; `GET/PUT /api/auth/me` |
| Catalog (public) | `GET /api/business-categories`, `/businesses`, `/businesses/{id}`, `/businesses/{id}/categories`, `/products`, `/products/{id}` |
| Customer | `/api/addresses`, `/api/cart`, `/api/cart/items`, `/api/orders`, `/api/orders/{id}/cancel`, `/api/products/{id}/reviews` |
| Business Admin | `/api/admin/business`, `/dashboard`, `/categories`, `/products` (+ `/stock`, `/images`), `/orders`, `/customers`, `/reports/sales` |
| Super Admin | `/api/superadmin/dashboard`, `/businesses` (+ `/approve`, `/reject`, `/suspend`, `/activate`), `/users/{id}/status`, `/business-categories`, `/audit-logs` |

In Development the OpenAPI document is at http://localhost:5125/openapi/v1.json.

## Roadmap (later phases)

- Online payment gateway (currently Cash on Delivery)
- Push notifications (Firebase Cloud Messaging)
- Subscription plans for businesses
- Cloud hosting and image storage (currently local disk)
