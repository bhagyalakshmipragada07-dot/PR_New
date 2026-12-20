# Trendy Threads – Clothing Store App (`clothing-store` branch)

A single clothing shop app with two kinds of users: the **store admin** and **customers**.
The full multi-business MultiMart version (with Super Admin and many shops) lives on the `main` branch.

| Layer | Technology |
|-------|------------|
| Mobile app | Angular 22 + Ionic 9 + Capacitor 9 (Android/iOS, also runs in a browser) |
| Back end | ASP.NET Core (.NET 10) minimal APIs, EF Core 10 |
| Database | PostgreSQL (SQLite is used for automated tests) |
| Auth | JWT access tokens (30 min) + rotating refresh tokens (14 days), role-based access |

## How it works

1. **Customers** create an account with their email and password.
2. New accounts wait for approval. Until then the customer sees a "Waiting for approval" screen.
3. The **admin** approves (or rejects) the customer in **Customers → Waiting**.
4. Approved customers can browse the clothes (pictures, videos, sizes, colours, material), add them to the cart and order with Cash on Delivery.

| Role | Can do |
|------|--------|
| **Admin** (signs in with a username) | Dashboard; approve / reject / suspend customers; add and edit clothes with details, **pictures and videos**; categories; process orders; sales reports; **App settings – change the app name**, tagline, phone and address |
| **Customer** (signs in with email) | Browse, search and filter clothes; watch product videos; cart; Cash on Delivery checkout; track and cancel orders; review delivered products; manage addresses |

The app name set by the admin is shown on the sign-in screen, the shop header and the browser tab.

Uploads are checked by their file content: pictures JPG/PNG/WebP up to 5 MB (8 per product), videos MP4/MOV/WebM up to 50 MB (3 per product).

On first start the store is created with **10 sample clothes** in 4 categories (Men, Women, Ethnic Wear, Kids). Set `Seed:SampleProducts` to `false` to skip them.

## Run it locally

### 1. Database (PostgreSQL)

```powershell
# as the postgres superuser
psql -U postgres -c "CREATE USER multimart WITH PASSWORD '<app-password>';"
psql -U postgres -c "CREATE DATABASE clothingstore OWNER multimart;"
```

### 2. Back end – http://localhost:5126

The admin account is created on first start from configuration. **Passwords are never stored in the repository**; set them with user-secrets:

```powershell
cd backend/MultiMart.Api
dotnet user-secrets set "ConnectionStrings:Default" "Host=localhost;Port=5432;Database=clothingstore;Username=multimart;Password=<app-password>"
dotnet user-secrets set "Seed:StoreAdminPassword" "<admin-password>"
dotnet run --launch-profile http
```

`appsettings.Development.json` sets the admin username (`bhagya`) and email. Sign-in is not case-sensitive, so `Bhagya` works too.
API docs (development): http://localhost:5126/openapi/v1.json

### 3. App – http://localhost:4201

```powershell
cd mobile-app
npm ci
npm start
```

In development two demo customers are seeded (password `Demo@12345`):
`customer@demo.multimart` (approved) and `pending@demo.multimart` (waiting for approval).

### Android app (APK) on your phone – from any network

1. Start the API and a free public HTTPS link to it (Cloudflare quick tunnel):
   `powershell -ExecutionPolicy Bypass -File backend\start-public.ps1`.
   It runs the API in Production mode with the database connection string and `Jwt:Key` from this PC's user-secrets,
   and prints the public address (also copied to the clipboard). Keep the window open.
2. The link changes every time the script starts. In the app, open **Server address** on the sign-in screen and
   paste the new address; no new APK is needed. The address built into the APK is `apiUrl` in
   `mobile-app/src/environments/environment.prod.ts`.
   (Same Wi-Fi only, without a tunnel: `dotnet run --launch-profile lan` and use `http://<PC IPv4>:5126`. Some
   Wi-Fi networks block devices from reaching each other; then use the tunnel.)
3. Build the APK (needs Java 21 and the Android SDK; `JAVA_HOME` and `ANDROID_HOME` set):

   ```powershell
   cd mobile-app
   npm run build
   npx cap sync android
   cd android; .\gradlew.bat assembleDebug
   ```

   The APK is `mobile-app/android/app/build/outputs/apk/debug/app-debug.apk`.
4. Copy it to the phone and open it (allow "Install unknown apps" for your file manager or browser).

This PC must be on with `start-public.ps1` running. For a permanent address, host the API on a server with HTTPS,
put its address in `apiUrl`, and set `server.androidScheme` back to `https` / `cleartext: false`
in `capacitor.config.ts`.

App icon and splash screen sources are in `mobile-app/assets`; regenerate with `npx @capacitor/assets generate --android`.

## Tests

```powershell
cd backend; dotnet test          # API integration tests (SQLite)
cd mobile-app; npm test; npm run lint
```

## Production checklist

- Set `Jwt:Key` (32+ random characters), the connection string and `Seed:StoreAdminPassword` through environment variables or a secret store.
- Set `Cors:Origins` to the app's origins and serve the API over HTTPS.
- Store uploads on persistent storage (`Storage:UploadsPath`).
