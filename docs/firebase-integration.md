# Firebase Integration Guide

## 1. Overview

NYC Transit Hub integrates Firebase Authentication
and Cloud Firestore to support authenticated user
accounts and personalized transit features.

### Implemented Features

- Google OAuth authentication
- Email and password registration
- Email and password authentication
- Persistent authentication sessions
- Password reset
- Email verification
- Personal account page
- Cloud-based station and route favorites
- Language preference synchronization
- Notification preference storage
- Optimistic favorite updates
- Independent favorite request states
- Error handling and rollback

## 2. Technology Stack

### Frontend

- React
- TypeScript
- Vite
- Firebase Web SDK
- TanStack Query
- Tailwind CSS
- React Router
- i18next

### Backend

- Java 21
- Spring Boot
- Firebase Admin SDK
- Cloud Firestore

## 3. Frontend Configuration

Navigate to the frontend directory:

```bash
cd frontend
npm install
```

Create a local environment file from the template.

Windows CMD:

```cmd
copy .env.example .env.local
```

macOS or Linux:

```bash
cp .env.example .env.local
```

Replace the API key placeholder in `.env.local`
with the Firebase Web App API key from the project
configuration.

The Firebase Web App configuration is available in:

Firebase Console > Project Settings > General > Your Apps

Start the frontend:

```bash
npm run dev
```

The local frontend is available at:

http://127.0.0.1:5173

The frontend requires valid Firebase configuration
before the application can initialize.

## 4. Backend Configuration

Java 21 is required.

Firebase integration requires an authorized Google
Cloud credential with appropriate Firebase
Authentication and Firestore permissions.

Do not store service account private keys inside
the repository.

### Windows CMD

```cmd
cd backend

set "FIREBASE_ENABLED=true"
set "FIREBASE_PROJECT_ID=dot-nyc-transit-hub"
set "GOOGLE_APPLICATION_CREDENTIALS=C:\path\to\service-account.json"

mvnw.cmd spring-boot:run
```

### macOS or Linux

```bash
cd backend

export FIREBASE_ENABLED=true
export FIREBASE_PROJECT_ID=dot-nyc-transit-hub
export GOOGLE_APPLICATION_CREDENTIALS="/path/to/service-account.json"

./mvnw spring-boot:run
```

The backend runs at:

http://localhost:8080

Authorized credentials must be provisioned securely
by the project administrator.

## 5. Firebase Authentication Configuration

Enable the following authentication providers:

- Email and Password
- Google

For local development, configure these authorized
domains in Firebase Authentication:

- localhost
- 127.0.0.1

Add the production domain before deployment.

## 6. Application Architecture

The frontend authenticates users using Firebase
Authentication.

Authenticated API requests include a Firebase ID
token in the Authorization header.

The Spring Boot backend verifies the token using
the Firebase Admin SDK before accessing user data.

User records are associated with the verified
Firebase UID rather than a client-provided user ID.

The frontend does not access Firestore directly.

## 7. API Endpoints

| Method | Endpoint                   | Description                     |
| ------ | -------------------------- | ------------------------------- |
| GET    | /api/me                    | Retrieve user profile           |
| PATCH  | /api/me/preferences        | Update preferences              |
| GET    | /api/me/favorites          | Retrieve favorites              |
| POST   | /api/me/favorites          | Add favorite                    |
| DELETE | /api/me/favorites/{id}     | Remove favorite                 |
| GET    | /api/me/notifications      | Retrieve notification statuses  |
| PATCH  | /api/me/notifications/{id} | Update notification read status |

All personal account endpoints require a valid
Firebase ID token.

## 8. Firestore Structure

```text
users/
  {uid}/
    uid
    email
    displayName
    preferences/
      language
      notificationsEnabled
    favorites/
      {favoriteId}/
        favoriteId
        type
        targetId
    notificationStatus/
      {notificationId}/
        notificationId
        read
```

Preferences are stored as a map inside the user
document. Favorites and notification statuses are
stored in subcollections.

## 9. Favorites Performance

The favorites interface uses optimistic updates
to provide immediate visual feedback.

Each favorite has an independent pending state.

Failed requests restore the previous favorite
state without intentionally affecting unrelated
favorite operations.

## 10. Security

- Verify Firebase ID tokens on the backend.
- Retrieve personal data using verified user IDs.
- Isolate favorites between user accounts.
- Restrict CORS to configured origins.
- Deny direct client access to Firestore.
- Never commit service account private keys.
- Never log authentication tokens or passwords.
- Keep local credential configuration outside Git.

## 11. Testing

Frontend production build:

```bash
npm run build
```

Backend tests on Windows:

```cmd
mvnw.cmd test
```

Backend tests on macOS or Linux:

```bash
./mvnw test
```

Manual integration testing should cover:

- Google sign-in and popup cancellation
- Email registration and sign-in
- Incorrect password handling
- Email verification
- Password reset
- Session persistence
- Station and route favorites
- Favorite creation and deletion
- Concurrent favorite operations
- Failed request rollback
- Cross-account data isolation
- Language preference synchronization
- Notification preference persistence

## 12. Known Limitations

- Google popup cancellation may take several
  seconds to complete.
- Browser COOP warnings may still appear.
- Notification preferences are stored, but
  personalized notification delivery is not
  implemented in this integration.
- The frontend currently requires Firebase
  configuration during initialization.
- Production deployment requires additional
  authorized-domain and CORS configuration.
- Frontend bundle size optimization remains a
  future improvement.
- Concurrent preference updates and registration
  profile initialization require further testing.
