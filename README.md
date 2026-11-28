# FocusGuard

FocusGuard is a local context-aware distraction-management system built with FastAPI, SQLite, vanilla JavaScript, and a Chrome Manifest V3 extension.

## Project Structure

```text
StudentFocus/
  app.py
  requirements.txt
  focusguard.db
  backend/
    main.py
    database.py
    models.py
    schemas.py
    routes/
    services/
  frontend/
    index.html
    static/
  extension/
    manifest.json
    background/
    content/
    popup/
    blocked/
  tests/
```

## Requirements

- Windows
- Python 3.12
- Google Chrome or Microsoft Edge

## Install

Open PowerShell in the project folder:

```powershell
py -3.12 -m venv .venv
.\\.venv\\Scripts\\Activate.ps1
python -m pip install -r requirements.txt
```

Activation places the project virtual environment first in the terminal's command search path. If PowerShell blocks activation, use:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\\.venv\\Scripts\\Activate.ps1
```

## Run the Backend

```powershell
python app.py
```

Open:

- Dashboard: http://127.0.0.1:8000/dashboard
- API documentation: http://127.0.0.1:8000/docs
- Health check: http://127.0.0.1:8000/api/health

Keep this terminal running while using the extension.

For a Windows one-click startup, double-click [start-focusguard.bat](start-focusguard.bat). The script creates the virtual environment if needed, installs dependencies, starts the API, and opens the dashboard.

## Deploy a Free Demo on Render

The `render.yaml` file lets Render build and run the dashboard and FastAPI backend from the same service. The `.python-version` file selects Python 3.12 so Render uses the same supported Python version as local development.

1. Push this project to a GitHub repository. Do not upload `.venv/` or `focusguard.db`.
2. Sign in to [Render](https://render.com), choose **New** > **Blueprint**, and connect the repository.
3. Keep the service on the **Free** plan and deploy the Blueprint.
4. Open the service URL provided by Render. The dashboard is available at the root URL, and the API health check is at `/api/health`.

**Important:** this free demo uses SQLite on Render's temporary filesystem. Profiles, sessions, and other saved data can be erased when the service restarts, spins down, or is redeployed. Free services can also take about a minute to wake after inactivity. For durable SQLite data, Render requires a paid web service with a persistent disk.

## Load the Browser Extension

1. Open `chrome://extensions` or `edge://extensions`.
2. Enable Developer mode.
3. Select **Load unpacked**.
4. Choose the `extension` folder inside this project.
5. Open the extension popup and select a profile.

After code changes, click **Reload** on the extension in the browser extensions page.

The extension connects to the deployed service URL in `extension/config.js`. To run it against a local backend instead, change that URL to `http://127.0.0.1:8000` and reload the extension.

The YouTube content filter runs at document start, pauses media while checking a watch page, and resumes playback only after an approved channel is verified.

## Run Tests

```powershell
python -m pytest -q
```

The tests cover profile CRUD, session lifecycle, event storage, analytics, reports, restriction files, YouTube filtering structure, and integration flows.

## Main Features

- Independent focus profiles
- Blocked and allowed website domains
- Strict-mode allowlisting
- Chrome Declarative Net Request restrictions
- Focus timer with pause/resume
- 2-minute and 5-minute emergency access
- YouTube channel allowlisting and Shorts filtering
- Weekly/monthly analytics
- CSV report export
- SQLite persistence

## Known Limitations

- YouTube channel ownership can only be inferred from visible page metadata and channel links.
- YouTube DOM selectors and page structure can change.
- The browser cannot block native desktop applications.
- PDF export is not required for the current MVP.
- Cloud/Supabase synchronization is not enabled locally.
