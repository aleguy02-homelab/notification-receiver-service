# Notif Recv Service

Lightweight notification service: POST JSON toasts, view them in the browser via SSE.

## Run locally

```bash
cp .env.example .env
# Edit .env and set API_KEY
npm install
npm start
```

- Open http://localhost:3000/toast for the UI.
- POST toasts: `curl -X POST http://localhost:3000/toast -H "x-api-key: YOUR_KEY" -H "Content-Type: application/json" -d '{"severity":"HIGH","title":"Alert","body":"Details"}'`

## Run with Docker

```bash
docker build -t notif-recv-service .
docker run -p 3000:3000 -e API_KEY=your-secret notif-recv-service
```

## API

| Method | Path | Description |
|--------|------|-------------|
| GET | /toast | Single-page frontend |
| GET | /toast/events | SSE stream of toasts |
| POST | /toast | Send toast (requires `x-api-key`, body: `severity`, `title`, optional `body`) |

Severity: `HIGH` \| `MEDIUM` \| `LOW`.
