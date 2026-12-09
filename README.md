# RecruiterConnect

A local Flask + SQLite job-post analyzer and recruiter contact organizer.

## Features
- Analyze user-provided job-post text
- Match Java Developer, C2C, Bench, Sales, W2, Full-Time and Hotlist keywords
- Check US location and last-24-hours timestamp
- Extract email addresses explicitly present in supplied text
- Save matching posts and recruiter contacts in SQLite
- Create and copy email drafts (does not send emails)
- Export saved posts to CSV
- JSON REST API

## Setup (Windows / VS Code)

```powershell
python -m venv venv
venv\Scripts\activate
python -m pip install -r requirements.txt
python app.py
```

Open http://127.0.0.1:5000

## API endpoints
- `GET /api/health`
- `GET /api/stats`
- `POST /api/analyze` with `{"posts":[{"post_text":"...","country":"USA","posted_at":"2026-12-03T10:00:00+05:30","post_url":""}]}`
- `GET /api/posts`
- `GET, POST /api/recruiters`
- `DELETE /api/recruiters/<id>`
- `GET, POST /api/drafts`
- `GET /api/export.csv`

## Notes
This is a local educational demo. It does not automate LinkedIn login, scrape LinkedIn, or send emails. Use only data you are authorized to process, verify contact details, and review drafts before sending. The Flask debug server is for local development only; do not expose it to the public internet.
