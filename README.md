# NYC Transit Hub

NYC Transit Hub helps riders find a nearby subway station, check live arrivals, and plan a trip with up to one transfer. The interface is available in English and Simplified Chinese.

## What riders can do

- **Find a station.** Explore the subway map, search by name or line, or share your location to see the five closest stations by straight-line distance.
- **Plan a trip.** Compare direct and one-transfer routes and see where to board, change trains, and get off. Estimates use MTA schedules and known minimum transfer times, and exclude waiting time.
- **Check service before leaving.** View live arrival predictions by station and boarding stop, line alerts, and elevator or escalator outages.
- **Personalize the dashboard.** Sign in to save stations and lines, manage preferences, and see alerts for favorite lines.

## Run locally

Use JDK 21 or newer and Node.js 24.12 or newer. Start the two services in separate terminals from the repository root.

**Backend** (PowerShell)

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

On macOS or Linux, use `./mvnw spring-boot:run`. The Spring Boot API runs on port 8080. [Check backend health](http://localhost:8080/api/health).

**Frontend**

Before the first run, copy `frontend/.env.example` to `frontend/.env.local` and replace the API key placeholder with the project's Firebase Web App API key. Cloud favorites and account preferences also require Firebase Admin credentials on the backend. [Firebase setup guide](docs/firebase-integration.md).

```sh
cd frontend
npm ci
npm run dev
```

Open the [subway map](http://127.0.0.1:5173). To try a trip, open **Plan a Trip**, select a starting station and destination from the search results, then choose **Find Route**.

## Team and technical guides

| Module | Owner | Implementation |
| --- | --- | --- |
| A · Transit data and backend | Shiheng Fan | Spring Boot serves stations, live arrivals, and scheduled journeys. [Transit API guide](backend/README.md) |
| B · Maps and trip search | Chris Xia | React, TypeScript, and Leaflet power the map and trip planner. [Frontend integration guide](frontend/INTEGRATION.md) |
| C · Service and accessibility | Yu-Chen Chung | The status page reads MTA alerts and equipment outage feeds. [Data sources and refresh behavior](docs/module-c.md) |
| D · Accounts and personalization | Minghao Zhang | Firebase Authentication and Cloud Firestore support accounts, favorites, and preferences. [Module D documentation](docs/module-d.md) |
