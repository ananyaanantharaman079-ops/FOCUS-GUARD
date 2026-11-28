# FocusGuard Demonstration

Estimated duration: 5 minutes.

## Before the Demonstration

1. Start FocusGuard with `start-focusguard.bat`.
2. Load the `extension` folder in Chrome or Edge.
3. Open `http://127.0.0.1:8000/dashboard`.
4. Open `http://127.0.0.1:8000/docs` in a second tab.

## 1. Profiles

1. Open **Focus Profiles**.
2. Show the four seeded profiles.
3. Create or edit a custom profile.
4. Explain that each profile has its own blocked domains, allowed domains, YouTube channels, timer, strict mode, and override limit.

## 2. Website Restrictions

1. Open **Website Blocking**.
2. Select a profile.
3. Add or edit blocked domains.
4. Select Deep Work Mode and explain strict allowlisting.

## 3. Focus Session

1. Open **Focus Session**.
2. Select a profile.
3. Set a short session duration for the demonstration.
4. Enter a goal.
5. Start the session.
6. Pause and resume once.
7. End the session.

Show that the session is saved in `/api/sessions`.

## 4. Distraction Interception

1. Activate a profile containing a blocked domain.
2. Visit that domain.
3. Show the branded FocusGuard restriction page.
4. Demonstrate a 2-minute emergency override.
5. Explain that Chrome alarms restore restrictions afterward.

## 5. YouTube Educational Mode

1. Open **YouTube Mode**.
2. Add a channel handle or channel ID.
3. Enable Shorts filtering.
4. Explain that the content script fails safely when identity cannot be verified.

## 6. Analytics

1. Open **Analytics**.
2. Show focus hours and completion rate.
3. Explain that values come from SQLite sessions and events.
4. Download a weekly or monthly CSV report.

## Closing Summary

- FastAPI and SQLite provide persistent backend data.
- Manifest V3 and Declarative Net Request provide browser blocking.
- Vanilla JavaScript keeps the extension simple.
- The browser extension caches restrictions locally.
- Python performs the report and analytics calculations.
