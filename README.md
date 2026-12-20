# PR_New – Task Manager Mobile App

A mobile task manager app built with **Angular + Ionic** (front end, runs on Android/iOS via Capacitor) and an **ASP.NET Core (.NET 10) Web API** (back end).

```
PR_New/
├── backend/TaskApi/   # .NET 10 minimal Web API  (http://localhost:5125)
└── mobile-app/        # Ionic + Angular + Capacitor mobile app (http://localhost:4200)
```

## Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js](https://nodejs.org/) (LTS recommended)
- For device builds: Android Studio (Android) and/or Xcode on macOS (iOS)

## Run the back end

```bash
cd backend/TaskApi
dotnet run
```

The API listens on `http://localhost:5125`.

| Method | Endpoint          | Description            |
|--------|-------------------|------------------------|
| GET    | `/api/tasks`      | List all tasks         |
| GET    | `/api/tasks/{id}` | Get a single task      |
| POST   | `/api/tasks`      | Create `{ "title" }`   |
| PUT    | `/api/tasks/{id}` | Update `{ "title"?, "isDone"? }` |
| DELETE | `/api/tasks/{id}` | Delete a task          |

Tasks are stored in memory, so they reset when the API restarts.

## Run the mobile app (in the browser)

```bash
cd mobile-app
npm install
npm start
```

Then open http://localhost:4200. For a phone-sized view, use your browser's device toolbar (F12, then Ctrl+Shift+M).

The API address is set in `mobile-app/src/environments/environment.ts`.

## Run on Android / iOS

```bash
cd mobile-app
npm run build
npx cap add android      # or: npx cap add ios
npx cap sync
npx cap open android     # opens Android Studio
```

> On the Android emulator, `localhost` points at the emulator itself. Change `apiUrl` in
> `src/environments/environment.prod.ts` to `http://10.0.2.2:5125/api`. On a physical device,
> use your PC's LAN IP address instead.
