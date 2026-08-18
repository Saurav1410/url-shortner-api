# 🚀 URL Shortener & Click Analytics REST API

A production-grade, interview-ready REST API URL Shortener built with **Node.js, Express, PostgreSQL (Neon DB)**, featuring real-time click tracking, daily aggregated analytics, rate limiting, and an interactive testing dashboard.

---

## 🎯 What It Is & Key Features

- ⚡ **URL Shortening**: Generates collision-resistant 6-character Base62 short codes or supports custom aliases (`my-campaign`).
- 🔄 **302 URL Redirection**: Blazing fast HTTP redirection with asynchronous, non-blocking click event tracking.
- 📊 **Detailed Click Analytics**:
  - Total click count.
  - Time-series daily clicks (`clicksByDay`) over configurable timeframes.
  - Top referrers (`google.com`, `twitter.com`, `Direct`, etc.).
  - User-Agent device, browser, and OS breakdowns.
  - Recent click event audit log.
- 🛡️ **Defensive Engineering**:
  - RFC-compliant URL validation (protocols, hostnames, length checks).
  - Reserved keywords protection (`/health`, `/api`, `/analytics`, etc.).
  - In-memory sliding-window IP Rate Limiter.
  - Centralized error handling with structured JSON responses.
- 🐘 **PostgreSQL (Neon) with Auto-Migrations**:
  - Relational schema with foreign keys and cascading deletes.
  - Optimized B-Tree and composite indexes for high-throughput lookups and time-series aggregation.
- 💻 **Interactive UI Dashboard**: Built-in visual dashboard for instant testing, copying links, and inspecting analytics charts.

---

## 🏗️ Architecture & Database Schema

### Schema Design (`PostgreSQL`)

```sql
-- 1. Links / URLs Table
CREATE TABLE IF NOT EXISTS links (
    id SERIAL PRIMARY KEY,
    code VARCHAR(32) UNIQUE NOT NULL,
    original_url TEXT NOT NULL,
    clicks_count INTEGER DEFAULT 0 NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- B-Tree index for O(log N) short code lookups
CREATE INDEX IF NOT EXISTS idx_links_code ON links(code);
CREATE INDEX IF NOT EXISTS idx_links_created_at ON links(created_at);

-- 2. Click Events Table (Analytics)
CREATE TABLE IF NOT EXISTS clicks (
    id SERIAL PRIMARY KEY,
    link_id INTEGER REFERENCES links(id) ON DELETE CASCADE NOT NULL,
    referrer TEXT DEFAULT 'Direct',
    user_agent TEXT,
    ip_address VARCHAR(45),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Indexes for lightning-fast aggregation queries
CREATE INDEX IF NOT EXISTS idx_clicks_link_id ON clicks(link_id);
CREATE INDEX IF NOT EXISTS idx_clicks_created_at ON clicks(created_at);
CREATE INDEX IF NOT EXISTS idx_clicks_link_id_created_at ON clicks(link_id, created_at);
```

### Why These Database Decisions Matter (Interview Talking Points)
1. **`302 Found` vs `301 Moved Permanently`**:
   - `301` tells browsers to cache the destination URL locally. Future clicks never hit the server, breaking click analytics.
   - `302` ensures the browser always queries our server first, allowing us to record every single click event.
2. **`ON DELETE CASCADE`**:
   - Ensures when a link is deleted, all historical click logs are atomically pruned, preventing orphaned data records.
3. **Composite Index `(link_id, created_at)`**:
   - Allows the database engine to perform an Index-Only Scan or fast Range Scan when aggregating `clicksByDay` for a specific short link.
4. **Asynchronous Click Logging**:
   - Redirection does not block on write queries; the user gets redirected immediately while the click event is recorded concurrently in the background.

---

## 📡 REST API Reference

### Base URL: `http://localhost:5000`

| Method | Endpoint | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/links` | Shorten a new URL (auto or custom code) | `201 Created`, `400 Bad Request`, `409 Conflict` |
| `GET` | `/:code` | Redirect to original URL & log click event | `302 Found`, `404 Not Found` |
| `GET` | `/api/links/:code/analytics` | Get total clicks, daily trends & referrers | `200 OK`, `404 Not Found` |
| `GET` | `/api/links/:code` | Get link metadata (without redirecting) | `200 OK`, `404 Not Found` |
| `GET` | `/api/links` | List recent short links with pagination | `200 OK` |
| `DELETE`| `/api/links/:code` | Delete short link & cascade click logs | `200 OK`, `404 Not Found` |
| `GET` | `/health` | Service health & database connectivity | `200 OK`, `503 Service Unavailable` |

---

### Sample Requests & Responses

#### 1. Shorten a URL
```bash
curl -X POST http://localhost:5000/api/links \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://developer.mozilla.org/en-US/docs/Web/HTTP",
    "customCode": "mdn-http"
  }'
```

**Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Short link created successfully.",
  "data": {
    "id": 1,
    "code": "mdn-http",
    "originalUrl": "https://developer.mozilla.org/en-US/docs/Web/HTTP",
    "shortUrl": "http://localhost:5000/mdn-http",
    "clicksCount": 0,
    "createdAt": "2026-08-19T00:00:00.000Z",
    "updatedAt": "2026-08-19T00:00:00.000Z"
  }
}
```

#### 2. Get Link Analytics
```bash
curl http://localhost:5000/api/links/mdn-http/analytics?days=30
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "link": {
      "id": 1,
      "code": "mdn-http",
      "originalUrl": "https://developer.mozilla.org/en-US/docs/Web/HTTP",
      "shortUrl": "http://localhost:5000/mdn-http",
      "clicksCount": 42
    },
    "analytics": {
      "totalClicks": 42,
      "timeframeDays": 30,
      "clicksByDay": [
        { "date": "2026-08-18", "clicks": 18 },
        { "date": "2026-08-19", "clicks": 24 }
      ],
      "topReferrers": [
        { "referrer": "twitter.com", "clicks": 25 },
        { "referrer": "google.com", "clicks": 12 },
        { "referrer": "Direct", "clicks": 5 }
      ],
      "devices": [
        { "name": "Desktop", "clicks": 30 },
        { "name": "Mobile", "clicks": 12 }
      ],
      "browsers": [
        { "name": "Chrome", "clicks": 28 },
        { "name": "Safari", "clicks": 14 }
      ]
    }
  }
}
```

---

## 🛠️ Local Development Setup

### 1. Clone & Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Create a `.env` file from the example template:
```bash
cp .env.example .env
```
Fill in your Neon PostgreSQL connection string:
```env
PORT=5000
NODE_ENV=development
BASE_URL=http://localhost:5000
DATABASE_URL=postgresql://username:password@ep-sample-neon.tech/neondb?sslmode=require
```

### 3. Start the Server
```bash
# Development mode with hot reloading
npm run dev

# Production start
npm start
```
Open **`http://localhost:5000`** in your browser to view the interactive dashboard.

### 4. Run Automated Tests
```bash
npm test
```

---

## 📮 Postman Collection

Import `postman_collection.json` into Postman to instantly test all endpoints:
1. Open Postman -> Click **Import**.
2. Select the `postman_collection.json` file in this repository.
3. Set the `{{baseUrl}}` variable to `http://localhost:5000` or your deployed Render URL.

---

## 🚀 Deployment to Render

1. Push this repository to GitHub.
2. Go to [Render Dashboard](https://dashboard.render.com/) -> Click **New +** -> **Web Service**.
3. Connect your GitHub repository.
4. Render will automatically detect `render.yaml` or you can configure manually:
   - **Environment**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
5. Add Environment Variables in Render:
   - `DATABASE_URL`: Your Neon connection string (`postgresql://...sslmode=require`)
   - `BASE_URL`: `https://your-app-name.onrender.com`
   - `NODE_ENV`: `production`
6. Deploy! Your URL Shortener is now live with automatic HTTPS.
