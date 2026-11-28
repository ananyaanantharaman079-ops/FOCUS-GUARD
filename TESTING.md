# FocusGuard Testing

Run all tests:

```powershell
python -m pytest -q
```

## Automated Test Cases

| ID | Feature | Steps | Expected result |
|---|---|---|---|
| FG-001 | Health endpoint | Start API and request `/api/health` | HTTP 200 with service status |
| FG-002 | Dashboard | Request `/dashboard` and `/static/styles.css` | HTML and CSS return HTTP 200 |
| FG-003 | Profile creation | POST a valid profile | HTTP 201 and normalized domains |
| FG-004 | Invalid profile | POST blank name or duration zero | HTTP 422 |
| FG-005 | Profile edit/delete | PUT and DELETE a created profile | Updated result and HTTP 204 |
| FG-006 | Default profiles | Start the app | Four default profiles are seeded once |
| FG-007 | Session lifecycle | Start, pause, resume, complete | Status transitions correctly |
| FG-008 | Session validation | Start with missing profile ID | HTTP 404 |
| FG-009 | Event storage | POST blocked-attempt event | Event is normalized and stored |
| FG-010 | Manifest | Parse Manifest V3 JSON | Permissions and scripts are valid |
| FG-011 | Restriction page | Inspect blocked page files | HTML, CSS, and JavaScript exist |
| FG-012 | YouTube script | Inspect content script | MutationObserver, SPA navigation, fail-safe text exist |
| FG-013 | Emergency access | Inspect emergency controls and worker | 2/5-minute controls and alarm restoration exist |
| FG-014 | Weekly analytics | Request weekly endpoint | Correct metric keys and daily trend |
| FG-015 | Monthly analytics | Request monthly endpoint | Month-length daily trend |
| FG-016 | CSV export | Request CSV report | HTTP 200 and attachment headers |
| FG-017 | Integration | Create profile/session/event/report | End-to-end records and output |
| FG-018 | Restart persistence | Use two TestClient contexts | Existing profiles remain unchanged |

## Manual Browser Test Cases

### Website Blocking

1. Load the extension.
2. Start the local API.
3. Select Study Mode.
4. Visit a blocked domain.
5. Confirm the branded restriction page appears.
6. Try `www.` and a subdomain variant.

### Allowed Website

1. Select Deep Work Mode.
2. Confirm non-approved domains are restricted.
3. Add an allowed domain and confirm it remains accessible.

### Emergency Access

1. Open a blocked page.
2. Select 2 or 5 minutes.
3. Confirm access starts.
4. Confirm restriction returns after the alarm.
5. Confirm controls stop after the profile limit is reached.

### YouTube

1. Add a known channel to Study Mode.
2. Start a session.
3. Open YouTube Shorts.
4. Confirm Shorts are hidden.
5. Open an unapproved watch page.
6. Confirm fail-safe handling.
7. Navigate through YouTube SPA links.

### Timer

1. Start a custom-duration session.
2. Refresh the dashboard.
3. Confirm countdown continues from timestamps.
4. Pause and resume.
5. End and confirm restrictions stop.
