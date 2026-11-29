
# Module D — Authentication, Favorites, Dashboard and Multilingual Support

## 1. Module Responsibilities

- User authentication and registration
- Backend identity verification
- User data storage using Firestore
- Station and route favorites
- Personal dashboard
- In-app notifications
- English and Chinese multilingual support
- Reusable shared components

## 2. Current Development Progress

### 2.1 Preliminary Authentication

Implemented:
- Preliminary email and password sign-in.
- Backend password verification.
- HTTP session-based authentication.
- Session status checking.
- Logout functionality.
- Preliminary authentication merged into the main branch.

The preliminary authentication system is retained for local development.
Firebase authentication will be integrated separately.

### 2.2 Multilingual Support

Implemented:
- Installed i18next and react-i18next.
- Created English and Simplified Chinese translation files.
- Configured the i18next translation system.
- Created a reusable LanguageSwitcher component.
- Integrated language switching into the navigation bar.
- Saved language preferences using localStorage.
- Verified language switching in both directions.
- Verified language preference persistence after refreshing.
- Successfully passed the frontend production build.
- Expanded multilingual support across existing major frontend pages.
- See the Full Multilingual Support section for implementation and testing details.

### 2.3 Firestore User Data Storage

Implemented:
- Added the Firebase Admin SDK dependency.
- Created optional Firebase and Firestore configuration.
- Created Java models for user profiles, preferences, favorites,
  and notification read statuses.
- Implemented user profile creation and retrieval.
- Implemented language and notification preference updates.
- Implemented favorite station and route storage.
- Implemented favorite retrieval and deletion.
- Implemented notification read status storage.
- Implemented Firebase ID token verification.
- Implemented protected user REST API endpoints.
- Successfully compiled the backend after implementation.

Firebase connectivity and runtime data persistence testing are pending.

## 3. File Structure

### Frontend

- frontend/src/locales/en.json
- frontend/src/locales/zh.json
- frontend/src/i18n.ts
- frontend/src/components/LanguageSwitcher.tsx
- frontend/src/main.tsx
- frontend/src/App.tsx

### Backend

Base Java package: com.nyctransithub.backend

- auth/AuthController.java
- auth/FirebaseAuthService.java
- config/FirebaseConfig.java
- user/UserProfile.java
- user/UserPreferences.java
- user/Favorite.java
- user/NotificationStatus.java
- user/UserService.java
- user/UserController.java

The Firebase Admin SDK dependency is declared in backend/pom.xml.

## 4. Translation Integration Guide

Each module should provide its own English and Chinese translations.

Add matching translation keys to en.json and zh.json.

For example:

English:

"map": "Map"

Chinese:

"map": "地图"

Import the translation hook into a React component:

```tsx
import { useTranslation } from "react-i18next";
```

Inside the component:

```tsx
const { t } = useTranslation();
```

Replace hard-coded text with the corresponding translation key:

```tsx
{t("nav.map")}
```

The displayed text will update automatically when the user switches languages.

## 5. Language Preference Storage

The current frontend implementation saves the selected language
in the browser using localStorage.

English is the default and fallback language.

The backend now supports account-level language preference
storage using Firestore.

Frontend synchronization with Firestore is pending Firebase
authentication integration.

Supported languages:
- en: English
- zh: Simplified Chinese

## 6. Firestore Database Design

### 6.1 User Documents

Collection: users

Document path:

users/{uid}

Fields:

| Field | Type | Description |
| --- | --- | --- |
| uid | String | Firebase user identifier |
| email | String | User email address |
| displayName | String | User display name |
| preferences | Map | User preferences |

Each user document is identified by the UID obtained from
a verified Firebase ID token.

Existing user preferences are preserved when returning users
access their account.

### 6.2 User Preferences

Preferences are stored as a nested map in the user document.

| Field | Type | Default |
| --- | --- | --- |
| language | String | en |
| notificationsEnabled | Boolean | true |

Only en and zh are currently accepted as language values.

### 6.3 Favorites

Subcollection path:

users/{uid}/favorites/{favoriteId}

| Field | Type | Description |
| --- | --- | --- |
| favoriteId | String | Unique favorite document identifier |
| type | String | station or route |
| targetId | String | Station or route identifier |

Favorite document identifiers follow this format:

- station_{stationId}
- route_{routeId}

Using deterministic document identifiers prevents duplicate
favorites for the same station or route.

Station and route identifiers must follow the identifiers
provided by Module A.

Validation against Module A's actual transit data is pending.

### 6.4 Notification Read Status

Subcollection path:

users/{uid}/notificationStatus/{notificationId}

| Field | Type | Description |
| --- | --- | --- |
| notificationId | String | Notification identifier |
| read | Boolean | Whether the notification has been read |

Notification read statuses are stored separately for each user.

The actual transportation announcements are not duplicated
inside individual user documents.

Missing read-status records should be treated as unread
when the frontend integrates transportation announcements.

Read timestamps and announcement integration are pending.

### 6.5 Database Structure

```text
users/
  {uid}/
    uid
    email
    displayName
    preferences:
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

## 7. User REST API

Base path: /api/me

All endpoints require a valid Firebase ID token.

Authorization header:

Authorization: Bearer <Firebase ID token>

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | /api/me | Retrieve user profile |
| PATCH | /api/me/preferences | Update user preferences |
| GET | /api/me/favorites | Retrieve favorites |
| POST | /api/me/favorites | Add a favorite |
| DELETE | /api/me/favorites/{favoriteId} | Remove a favorite |
| GET | /api/me/notifications | Retrieve notification read statuses |
| PATCH | /api/me/notifications/{notificationId} | Update read status |

### 7.1 Update Preferences Example

PATCH /api/me/preferences

```json
{
  "language": "zh",
  "notificationsEnabled": true
}
```

### 7.2 Add Favorite Example

POST /api/me/favorites

```json
{
  "type": "route",
  "targetId": "R"
}
```

The route ID above is illustrative and must match Module A's
actual route identifiers.

### 7.3 Update Notification Status Example

PATCH /api/me/notifications/{notificationId}

```json
{
  "read": true
}
```

### 7.4 Security Design

- The frontend communicates with the Spring Boot backend.
- The backend verifies Firebase ID tokens.
- The UID is obtained from the verified token.
- The frontend cannot select another user's UID.
- User data is stored under the authenticated user's UID.
- Invalid or missing tokens are rejected when Firebase is enabled.
- Invalid request values are rejected.
- Firebase credentials must not be committed to GitHub.

Runtime authorization and account isolation testing are pending.

## 8. Firebase Configuration

Firebase integration is disabled by default.

The backend uses the following configuration properties:

- firebase.enabled
- firebase.project-id

Spring Boot environment variable equivalents:

- FIREBASE_ENABLED
- FIREBASE_PROJECT_ID

The Firebase Admin SDK uses Google Application Default Credentials.

For local development, credentials may be supplied through:

GOOGLE_APPLICATION_CREDENTIALS

This must reference a securely stored credentials file outside
the repository.

The preliminary local sign-in implementation remains available
when Firebase integration is disabled.

The protected /api/me endpoints are registered only when
Firebase integration is enabled.

The preliminary session-based login does not provide Firebase
ID tokens and cannot authorize Firestore user API requests.


## 9. Testing Results

### Completed

- [x] Frontend production build before Firestore implementation
- [x] Java data models compilation
- [x] Firebase Admin SDK dependency resolution
- [x] Firebase configuration compilation
- [x] User storage service compilation
- [x] Firebase token verification service compilation
- [x] User REST API controller compilation
- [x] Existing automated backend test suite
- [x] Backend startup without Firebase configuration
- [x] Frontend startup
- [x] Post-merge preliminary sign-in
- [x] Login session persistence after refresh
- [x] Logout functionality
- [x] Signing in again after logout
- [x] English to Chinese switching
- [x] Chinese to English switching
- [x] Language preference persistence after refresh
- [x] Dedicated UserService unit test command
- [x] Dedicated UserController unit test command
- [x] Full backend test command after adding Module D tests

### Dedicated Module D Unit Tests

15 unit tests were written across two test classes:

- UserServiceTest.java: 11 tests
- UserControllerTest.java: 4 tests

Test coverage includes:
- Input validation
- Default user preferences
- Default notification read status
- Missing and invalid token handling using mocks
- Authenticated UID usage
- Separate user data requests
- Deterministic favorite document identifiers

The tests use mocked Firebase and Firestore dependencies.
The Maven test command completed successfully.

### Pending

- [ ] Firebase connection testing
- [ ] Real Firebase ID token verification
- [ ] Real database persistence testing
- [ ] Favorites persistence after login and logout
- [ ] Database-level duplicate favorites testing
- [ ] Notification read status persistence
- [ ] Real account isolation testing
- [ ] Account-level language preference synchronization
- [x] Bilingual implementation across existing major frontend pages
- [ ] Complete multilingual regression testing and future module integration


## 10. Pending Development

- Firebase email registration and authentication
- Google sign-in
- Firebase runtime configuration
- Frontend authentication integration
- Live Firebase-backed Favorites integration
- Personal dashboard
- In-app notification frontend functionality
- Account-level language preference synchronization
- Station and route identifier validation
- Notification identifier validation
- Database timestamps
- Maintain bilingual support for future Modules A, B and C updates
- Firestore security configuration and verification

## 11. Known Issues and Limitations

During previous local testing on port 5174, station data and
line filters failed to load. The cause was not verified.

This did not prevent language-switching tests from passing.

The Firestore backend has successfully compiled but has not
yet been tested against an actual Firebase project.

The current notification API returns read statuses rather
than actual transportation announcements.

Firebase authentication and preliminary session-based
authentication are currently separate.

Post-merge Module D regression testing passed.
Map station loading and line filter issues remain unresolved
and are deferred to the responsible module.

Actual Firebase connectivity, persistence, and account
isolation testing remain pending.



## Favorites Functionality (收藏功能)

### Implementation Status

The Favorites frontend implementation has been completed
and manually tested in development demo mode.

### Implemented Features

- Reusable favorite star button.
- Add and remove favorite subway stations.
- Add and remove favorite subway routes.
- Dedicated My Favorites page.
- Favorite station and route counters.
- Shared favorites state across pages.
- Navigation integration.
- English and Chinese language support.
- Favorites persistence after page refresh.
- Demo favorites persistence after signing out and signing in again.
- Signed-out access restrictions.
- Favorites API client for future Firebase integration.

### Frontend Files

New files:

- `frontend/src/api/favorites.ts`
- `frontend/src/components/FavoriteButton.tsx`
- `frontend/src/components/FavoriteRoutes.tsx`
- `frontend/src/context/FavoritesContext.tsx`
- `frontend/src/pages/FavoritesPage.tsx`

Updated files:

- `frontend/src/App.tsx`
- `frontend/src/pages/StationsPage.tsx`
- `frontend/src/pages/ServiceStatusPage.tsx`

### Backend API Integration

The frontend API client supports the existing endpoints:

- GET `/api/me/favorites`
- POST `/api/me/favorites`
- DELETE `/api/me/favorites/{favoriteId}`

Supported favorite types:

- `station`
- `route`

Favorite identifiers follow the backend format:

`{type}_{targetId}`

Firebase ID tokens are required for live protected API requests.

### Temporary Demo Storage

Until Firebase authentication is fully integrated,
favorites are stored in browser localStorage using:

`nyc-transit-demo-favorites`

Demo storage is enabled for signed-in users in development
mode. It is separate from real Firestore storage and is
not isolated by user account.

### Testing Results

Passed:

- Frontend production build.
- TypeScript compilation.
- Targeted ESLint checks for all eight Favorites-related
  TypeScript files.
- Favorites navigation and page rendering.
- Sign-in integration.
- Signed-out access restriction on Favorites page.
- Adding and removing favorite stations.
- Adding and removing favorite subway routes.
- Displaying saved favorites and accurate counters.
- Removing favorites from the personal Favorites page.
- Synchronization across pages.
- Persistence after refreshing.
- Demo persistence after signing out and signing in again.
- English and Chinese language switching.

### Known Issues and Limitations

- Live Firebase authentication remains pending.
- Real Firestore persistence has not been verified.
- Account-specific favorites and account isolation have
  not been verified.
- The authenticated Firebase UI still needs to be enabled
  when Firebase authentication is integrated.
- Demo favorites are shared within the same browser.
- The full frontend automated test command reported
  three passes and one failure involving module resolution
  in the existing transit service.
- The initial full frontend ESLint check reported five
  errors. The Favorites-related error was addressed using
  a targeted React Fast Refresh lint exception.
  Four other errors remain outside the Favorites files
  checked.
- The relevant transit service, journey page, test files,
  and package.json are unchanged relative to local main.
  Baseline failures have not been independently reproduced.
- An existing AbortSignal.any() browser compatibility
  issue prevented station loading in the original browser.
  Manual Favorites testing succeeded in Chrome.

### Future Work

- Complete Firebase frontend authentication integration.
- Supply Firebase ID tokens to the Favorites provider.
- Enable the Favorites UI for authenticated Firebase users.
- Verify live Firestore persistence.
- Verify account isolation.
- Add dedicated automated Favorites tests.

---

## Full Multilingual Support (完善中英文双语支持)

### Implementation Status

Comprehensive English and Simplified Chinese interface
support has been implemented across the existing major
frontend pages.

The implementation extends the existing i18next and
react-i18next configuration without adding another
translation framework.

### Implemented Features

- Bilingual global website title and subtitle.
- Bilingual navigation and authentication controls.
- Bilingual sign-in page, validation messages and errors.
- Subway Map page translations.
- Station search, filters and search result translations.
- Station details and live arrival interface translations.
- Localized arrival countdowns and time formatting.
- Journey planner and station autocomplete translations.
- Route preferences and accessibility preference translations.
- Candidate route options and ranking label translations.
- Detailed journey and transfer instruction translations.
- Journey map legends, controls, tooltips and station popups.
- Journey loading, error, empty and cancelled states.
- Service notices and accessibility facility interface translations.
- Equipment status and facility type translations for recognized values.
- Bilingual Favorites interface and default button labels.
- Localized subway route badge tooltips and accessibility labels.
- Language switching without requiring a page reload.
- Existing localStorage language preference persistence.

### Translation Architecture

The existing translation system is reused:

- i18next
- react-i18next
- frontend/src/i18n.ts
- frontend/src/locales/en.json
- frontend/src/locales/zh.json
- frontend/src/components/LanguageSwitcher.tsx

English remains the default and fallback language.

Application-generated interface text is translated using
translation keys and language-aware presentation functions.

Dynamic values such as route counts, station identifiers,
arrival countdowns and journey durations use interpolation
and pluralization where appropriate.

Existing transit algorithms, API connections, route-ranking
logic and authentication behavior are preserved.

New York local time is retained for transit time formatting.

### Modified Frontend Files

Pages and application:

- frontend/src/App.tsx
- frontend/src/pages/MapPage.tsx
- frontend/src/pages/StationsPage.tsx
- frontend/src/pages/StationDetailPage.tsx
- frontend/src/pages/JourneysPage.tsx
- frontend/src/pages/ServiceStatusPage.tsx

Components:

- frontend/src/components/FavoriteButton.tsx
- frontend/src/components/JourneyMap.tsx
- frontend/src/components/JourneySearchStatus.tsx
- frontend/src/components/RouteOptions.tsx
- frontend/src/components/RoutePreferences.tsx
- frontend/src/components/RouteResults.tsx
- frontend/src/components/StationAutocomplete.tsx
- frontend/src/components/ui/RouteBadge.tsx

Presentation utilities:

- frontend/src/services/transitPresentation.ts

Translation dictionaries:

- frontend/src/locales/en.json
- frontend/src/locales/zh.json

Total modified frontend files: 17.

### Technical Verification

| Verification | Result |
| --- | --- |
| TypeScript compilation | Passed |
| Vite production build | Passed |
| Translation dictionary comparison | No missing translation counterparts identified after pluralization review |
| Shared component review | Completed |
| Targeted hardcoded interface attribute search | No matches |
| Full frontend ESLint | 4 errors, 0 warnings |
| Full frontend automated tests | 3 passed, 1 failed |

The translation dictionary comparison accounts for
English and Chinese pluralization differences.

The targeted source search inspected common hardcoded
interface attributes, including aria-label, placeholder,
loadingText, title and description. It was not an
exhaustive static analysis of every possible string.

### Manual Verification

Major interface sections were manually reviewed in Chrome
during implementation.

Verified or observed during development:

- Global header and sign-in interface translations.
- Subway Map page rendering and translations.
- Stations page and Station Details page rendering.
- Successful demonstration journey search.
- Translated candidate route options.
- Translated journey details and transfer instructions.
- Translated journey backend-not-connected error.
- Service and Accessibility page rendering.

The complete final manual regression checklist was not
independently recorded item by item.

Live arrival translations remain dependent on the
availability of live transit data.

### Known Issues and Limitations

- The production build completed successfully.
- Vite reported a non-blocking bundle-size warning because
  the generated JavaScript bundle was 655.54 kB.
- Full frontend ESLint reported four errors, matching
  the previously reported error count.
- Two observed ESLint errors involve existing React state
  updates inside useEffect in JourneysPage.tsx.
- The remaining lint errors were not individually compared
  against an independently reproduced baseline.
- Automated frontend tests reported three passes and one
  failure, consistent with the previous reported results.
- tests/transit.test.ts fails with ERR_MODULE_NOT_FOUND
  involving the apiClient import from transit.ts.
- The full automated test suite is therefore not passing.
- Real journey planning remains dependent on backend
  integration. Development demo searches remain available.
- Official station names, external geographic map labels
  and live MTA announcements are intentionally preserved.
- Unrecognized API-provided status values may remain in
  their original language.
- Some unrecognized technical errors use general localized
  guidance rather than translated diagnostic details.
- Third-party map controls may retain their default labels.
- Live Firebase authentication and Firestore persistence
  remain pending.
- Account-level language preference synchronization
  remains pending.

### Future Work

- Maintain matching English and Chinese translation keys
  when adding new interface functionality.
- Add dedicated automated multilingual regression tests.
- Review third-party map accessibility labels.
- Expand translations for recognized external status values
  where appropriate.
- Integrate account-level language preferences after
  Firebase authentication becomes available.
- Recheck multilingual behavior after real journey backend
  integration is completed.

### Development Branch

feature/full-multilingual-support

## In-App Notifications

### Implemented Features

- Notification bell displayed for signed-in users.
- Real-time unread notification count.
- Personalized MTA service alerts based on favorite subway routes.
- Automatic alert refresh every 60 seconds while active.
- Manual notification refresh.
- Mark individual notifications as read.
- Mark all notifications as read.
- Read-status persistence using localStorage.
- English and Chinese interface support.
- Loading, error, and empty-state handling.
- Keyboard Escape and outside-click dismissal.

### Implementation Files

- `frontend/src/hooks/useNotifications.ts`
  - Notification filtering, deduplication, unread count,
    read-status management, and localStorage persistence.
- `frontend/src/components/NotificationBell.tsx`
  - Notification bell, badge, dropdown panel, and controls.
- `frontend/src/App.tsx`
  - Notification bell integration into account controls.
- `frontend/src/locales/en.json`
  - English notification translations.
- `frontend/src/locales/zh.json`
  - Chinese notification translations.

### Existing Services Reused

- FavoritesContext
- MTA alerts API
- TanStack React Query cache
- Reusable Button component
- React-i18next translation system

### Manual Regression Testing

- [x] Notification bell appears after signing in.
- [x] Notification panel opens and closes.
- [x] No-favorites empty state displays correctly.
- [x] Chinese interface displays correctly.
- [x] MTA service alerts are displayed.
- [x] Unread count displays correctly.
- [x] Individual mark-as-read functionality works.
- [x] Mark-all-as-read functionality works.
- [x] Read status persists after browser refresh.
- [x] English and Chinese language switching works.
- [x] Removing favorite routes updates notifications.
- [x] Existing application functionality remains operational.
- [x] Frontend production build succeeds.
- [ ] Independent loading and network-error state testing.

### Current Limitations and Future Integration

- Notification read status is stored locally per browser.
- Future Firebase integration should associate notification
  read status with individual authenticated users.
- Official MTA alert content remains in its original English.
- Both current and upcoming service alerts are included.
- Notification logic is separated from the UI to facilitate
  future Firestore integration.
- Existing Firebase integration work remains independent.


## Personal Dashboard (个人仪表盘)

### Implemented Features

- Personal dashboard at `/dashboard`.
- Signed-in user access restriction.
- Welcome message and account status.
- Favorite subway route and station counts.
- Favorite route badges and station arrival links.
- Unread notification count.
- Personalized MTA service alerts.
- Mark individual notifications or all notifications as read.
- Shared notification read state between dashboard and bell.
- Quick navigation links to existing application pages.
- English and Chinese multilingual support.
- Loading, error, and empty states.
- Responsive styling using existing reusable UI components.

### Implementation Files

- `frontend/src/pages/PersonalDashboardPage.tsx`
- `frontend/src/hooks/useNotifications.ts`
- `frontend/src/App.tsx`
- `frontend/src/locales/en.json`
- `frontend/src/locales/zh.json`

### Architecture

The dashboard reuses FavoritesContext, useNotifications,
React Query, existing transit APIs, and react-i18next.

Notification read state is synchronized using
React useSyncExternalStore and persisted in localStorage.

No additional backend endpoints or dependencies are required.

### Verification

- Frontend production build: PASS
- Dashboard rendering: PASS
- Favorite station integration: PASS
- Dashboard-to-bell notification synchronization: PASS
- Bell-to-dashboard notification synchronization: PASS
- Browser refresh persistence: PASS
- Chinese language support: PASS
- Quick navigation: PASS
- Sign-out protection: PASS
- Sign-in recovery: PASS

### Current Limitations

- Demo favorites and notification read status are stored
  in the browser rather than individual Firebase accounts.
- Firebase account integration is being handled separately.
- Official MTA alert content remains in its original English.
- Service alert availability depends on the retrieved MTA feed.

### Final Code Quality Checks

- Frontend production build: PASS
- Dashboard-specific ESLint check: PASS
- Full repository ESLint: Four existing errors in
  Card.tsx and JourneysPage.tsx, unrelated to
  the Personal Dashboard implementation.
- Existing unrelated files were intentionally left unchanged.

