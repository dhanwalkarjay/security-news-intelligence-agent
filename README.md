# Security News Intelligence Agent

A full-stack cybersecurity news application that collects current security-related
articles, stores them in MongoDB, and uses an LLM to turn an article into
audience-specific analysis and security career suggestions.

The app is designed to help security learners and practitioners move from
discovering a security story to understanding its technical implications and
possible actions.

## What it does

- **Searches cybersecurity news:** Submit a keyword to query Google News RSS for
  matching cybersecurity coverage. The crawler processes up to eight results
  per request and removes duplicate article URLs.
- **Extracts and saves article content:** The backend attempts to retrieve
  article pages and extract paragraph text, capped at 6,000 characters. If a
  publisher page cannot be fetched or parsed, it keeps the available headline
  and RSS description instead.
- **Persists article records:** MongoDB is the primary store. Articles are
  upserted by URL so fetching the same story updates its record rather than
  adding a duplicate. If MongoDB is not configured or unavailable at startup,
  the app uses `backend/data/articles.json` as a local fallback.
- **Creates three AI analysis views:** Ask for a technical summary for security
  engineers, a beginner-friendly explanation, and an advanced practitioner
  brief.
- **Suggests security roles:** Provide skills such as SOC monitoring, Linux, or
  Python to receive three article- and skills-informed role suggestions.
- **Provides a simple web interface:** Fetch stories, select a saved article,
  enter skills, and view the generated results in a dark-themed Next.js UI.

> AI output is generated from the article text and may be incomplete or
> inaccurate. Verify security guidance and details against the original source.

## How it works

1. The Next.js page sends requests to `/api/...`.
2. A Next.js rewrite proxies them to the Express API (`BACKEND_URL`, default
   `http://127.0.0.1:5001`).
3. Express validates the request and routes news collection or analysis.
4. The news crawler reads Google News RSS; the content cleaner attempts to
   retrieve and parse each publisher page.
5. The article store writes or reads articles from MongoDB when connected, or
   from the local JSON file otherwise.
6. For analysis, the backend sends the selected article and optional skills to
   Groq through LangChain. Summary and job recommendation prompts are run in
   parallel, and the frontend displays their results.

## Technology

| Area | Technologies |
| --- | --- |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| Backend | Node.js, Express 5 |
| Database | MongoDB with Mongoose |
| LLM integration | LangChain `ChatGroq`, Groq API |
| News and page extraction | Google News RSS, Axios, `xml2js`, Cheerio |

## Requirements

- Node.js **20.9 or later**
- npm
- A Groq API key for AI analysis and job recommendations
- MongoDB (local or MongoDB Atlas) for database-backed persistence

MongoDB is optional at runtime because the backend has a JSON fallback. To use
MongoDB as the project database, set a MongoDB connection URI as described
below. News fetching also requires an internet connection to reach Google News
RSS and publisher websites.

## Getting started

### 1. Configure the backend

Create `backend/.env` (do not commit it) with your own values:

```dotenv
PORT=5001
FRONTEND_URL=http://localhost:3000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster-host>/<database>?retryWrites=true&w=majority
GROQ_API_KEY=<your-groq-api-key>
GROQ_MODEL=llama-3.1-8b-instant
```

Replace the placeholders with your MongoDB and Groq credentials. You may use
`MONGO_DIRECT_URI` instead; if both MongoDB variables are present, the backend
uses `MONGO_DIRECT_URI` first. If you prefer local MongoDB, set `MONGO_URI` to
its connection URI.

The backend defaults to port `5000` when `PORT` is omitted. The frontend proxy
defaults to port `5001`, so either set `PORT=5001` as above or configure the
frontend proxy to use the port on which your backend is listening.

### 2. Configure the frontend proxy

Create `frontend/.env.local`:

```dotenv
BACKEND_URL=http://127.0.0.1:5001
```

This is the URL used by the Next.js rewrite for `/api/:path*`. If the backend
uses a different host or port, update this value to match.

### 3. Install dependencies

From the repository root, install each application separately:

```bash
cd backend
npm install

cd ../frontend
npm install
```

### 4. Start the applications

Start the backend in one terminal:

```bash
cd backend
npm run dev
```

Start the frontend in another terminal:

```bash
cd frontend
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The backend health check
is available at [http://localhost:5001/health](http://localhost:5001/health)
when using the configuration above.

The backend also supports `npm start` for a non-watch-mode start. The frontend
supports `npm run build` followed by `npm start` to serve a production build.
Run `npm run lint` from `frontend/` to lint the frontend.

## API

All endpoints are served by the Express backend. The frontend reaches them
through its `/api` rewrite.

### `GET /health`

Returns the backend status and persistence mode:

```json
{
  "status": "ok",
  "mongo": "connected"
}
```

When MongoDB is unavailable, `mongo` is reported as `fallback-local-json`.

### `GET /`

Returns a short API welcome message and a `health` value indicating whether
MongoDB is connected or the backend is using its JSON fallback.

### `POST /api/news/fetch`

Fetches, extracts, and stores news for a keyword.

Request:

```json
{
  "keyword": "ransomware"
}
```

Success response:

```json
{
  "articles": [
    {
      "_id": "article-id",
      "title": "Article headline",
      "url": "https://example.com/article",
      "source": "Publisher",
      "publishedAt": "2026-01-01T00:00:00.000Z",
      "keyword": "ransomware",
      "content": "Extracted article text"
    }
  ]
}
```

An empty or missing keyword returns HTTP 400. A crawler or server error returns
an error response.

### `GET /api/news/articles`

Returns up to 50 saved articles, newest first. The frontend loads this list when
the page opens and uses it to populate the article selector.

### `POST /api/ai/analyze`

Analyzes a previously saved article. `skills` is optional and is used to
personalize the suggested roles.

Request:

```json
{
  "articleId": "article-id",
  "skills": "SOC monitoring, Linux, Python"
}
```

Response:

```json
{
  "title": "Article headline",
  "url": "https://example.com/article",
  "source": "Publisher",
  "summaries": {
    "technical": "Technical findings, detection, and mitigation.",
    "beginner": "A plain-language explanation of the story.",
    "advanced": "A concise practitioner-focused brief."
  },
  "jobRecommendations": "Recommended roles and short descriptions."
}
```

Missing `articleId` returns HTTP 400; an ID that does not match a saved article
returns HTTP 404. AI provider errors are reported by the API.

## Project structure

```text
.
├── backend/
│   ├── package.json            # Backend dependencies and start/dev scripts
│   ├── data/
│   │   └── articles.json       # Local persistence fallback
│   └── src/
│       ├── ai/
│       │   ├── agents/         # Article analysis, summaries, job suggestions
│       │   ├── crew.js         # LangChain/Groq model client
│       │   └── prompts.js      # Output formats and audience instructions
│       ├── crawler/
│       │   └── newsCrawler.js  # Google News RSS collection
│       ├── models/
│       │   └── Article.js      # Mongoose article schema and indexes
│       ├── routes/             # News and AI API endpoints
│       ├── storage/
│       │   └── articleStore.js # MongoDB and JSON storage operations
│       ├── utils/
│       │   └── contentCleaner.js # Publisher page text extraction
│       └── index.js            # Express app, CORS, MongoDB, health routes
└── frontend/
    ├── package.json            # Frontend dependencies and scripts
    ├── next.config.ts          # API proxy rewrite to the backend
    ├── eslint.config.mjs       # Frontend lint configuration
    ├── tsconfig.json           # TypeScript configuration
    └── app/
        ├── page.tsx            # Main news and analysis interface
        ├── layout.tsx          # App layout and page metadata
        └── globals.css         # Global styles and Tailwind import
```

## Data model

The MongoDB `Article` document contains:

| Field | Description |
| --- | --- |
| `title` | Required article headline |
| `url` | Required, unique source URL; used to upsert articles |
| `content` | Required extracted text or RSS-derived fallback text |
| `keyword` | Required keyword used for the news search |
| `source` | Publisher name when provided by the feed |
| `publishedAt` | Publication date when provided by the feed |
| `createdAt` | Record creation time; indexed and used for sorting |

There is also an index on `keyword`. In local JSON mode, article records are
written to `backend/data/articles.json` with the same core fields and a string
ID.

## Resume-ready project description

**Security News Intelligence Agent** — Built a full-stack cybersecurity news
application using Next.js, React, TypeScript, Node.js, Express, MongoDB, and
Groq/LangChain. Integrated Google News RSS collection and article-text
extraction; designed MongoDB persistence with URL-based upserts and a local
JSON fallback; and developed AI-powered technical, beginner, and advanced
article summaries plus skills-aware cybersecurity role recommendations.

### Skills demonstrated

- Full-stack application development and REST API design
- MongoDB document modeling, indexes, and Mongoose persistence
- External RSS/API integration and HTML content extraction
- LLM integration, prompt design, and parallel AI requests
- React/Next.js UI implementation and frontend-to-backend proxying
- Environment-based configuration and local development setup

## Configuration and troubleshooting

- **MongoDB reports `fallback-local-json`:** Check that `MONGO_URI` or
  `MONGO_DIRECT_URI` is set and that MongoDB is reachable. For Atlas, confirm
  the database user, connection string, and IP access list. The service can
  still run with JSON storage when MongoDB is unavailable at startup.
- **AI analysis fails:** Confirm `GROQ_API_KEY` is valid and that the Groq
  account/model is available. `GROQ_MODEL` is optional and defaults to
  `llama-3.1-8b-instant`.
- **News fetch returns no articles:** Check internet access and try a broader
  keyword. The backend fetches Google News RSS and returns only results supplied
  by that feed.
- **Frontend cannot reach the API:** Confirm the backend is running and that
  `BACKEND_URL` in `frontend/.env.local` matches its host and port. Restart the
  Next.js dev server after changing environment values.
- **Publisher text is missing or short:** Some publisher pages block automated
  requests or use markup the extractor cannot read. In that case the app keeps
  the RSS headline and description as fallback content.

## Current limitations

- News discovery depends on the availability and contents of Google News RSS.
- Article text extraction is best-effort and can be affected by publisher
  access restrictions or page structure.
- AI output depends on the selected Groq model and the available article text;
  it should be reviewed rather than treated as verified security advice.
- The repository does not currently define an automated backend test suite.
