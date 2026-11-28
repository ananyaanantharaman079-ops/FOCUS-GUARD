# FocusGuard Architecture

## Components

### FastAPI Backend

`backend/main.py` creates the application, mounts static dashboard files, seeds default profiles, and registers all API routers.

Python owns profile and session validation, SQLite persistence, activity-event storage, analytics calculations, reports, and CSV export.

### SQLite Database

SQLAlchemy stores:

- Focus profiles
- Focus sessions
- Activity events

Profiles and sessions are separate records. A session references one profile through `profile_id`.

### Dashboard

The dashboard is vanilla HTML, CSS, and JavaScript served by FastAPI. It calls `/api/*` endpoints and can be opened at `/dashboard`.

### Chrome Extension

The Manifest V3 extension contains:

- A popup profile selector
- A background service worker
- A YouTube content script
- A restriction page

The Chrome extension stores its active profile locally. It sends profile and session actions to the FastAPI backend while keeping cached browser restrictions available if the backend is temporarily offline.

## Restriction Flow

1. A user starts a session in the dashboard.
2. The backend creates a session record.
3. The dashboard tells the extension to start restrictions for the selected profile.
4. The service worker converts blocked and allowed domains into dynamic DNR rules.
5. Restricted navigation redirects to the local blocked page.
6. Emergency access creates a temporary allow rule.
7. A Chrome alarm removes the temporary rule when time expires.

## YouTube Flow

The content script reads the cached active profile and:

- Hides Shorts
- Checks visible channel links and page metadata
- Hides unverified cards
- Displays a fail-safe restriction when watch-page ownership cannot be verified

YouTube is not blocked completely; only non-approved content is filtered during an active educational profile.

## Analytics Flow

The analytics service reads sessions and activity events from SQLite, fills missing daily values with zeros, and calculates:

- Total focus time
- Completed/interrupted sessions
- Daily and profile distributions
- Blocked attempts
- Emergency overrides
- Completion rate
- Consistency
- Previous-period comparison
