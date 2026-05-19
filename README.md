# DA PA Audit

A Next.js app for bulk Domain Authority + Spam Score auditing via the
[DA PA Checker API](https://www.dapachecker.org). Upload a CSV → get DA, PA,
MozRank, and Spam Score for every unique domain → filter, sort, and export.

## Features

- **Server-side API key** — your `DAPACHECKER_API_KEY` is stored as a Vercel
  environment variable. The browser never sees it.
- **Auto-dedup** — within the uploaded CSV (unique domains only) and against
  your stored history (skips already-checked URLs).
- **Batched processing** — 30 URLs per request, run sequentially with live
  per-batch status (pending → processing → done/failed).
- **Results page** with filters (Spam < 5, Spam ≥ 5, DA ≥ 15, DA ≥ 50, DA ≥ 80),
  domain search, column sorting, and filtered CSV export.
- **Local history** — results persist in browser localStorage across sessions.

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Get your API key

Sign in at https://www.dapachecker.org and grab your Bearer token from the API
section.

### 3. Run locally

Create `.env.local` (copy from `.env.example`):

```
DAPACHECKER_API_KEY=your_bearer_token_here
```

Then:

```bash
npm run dev
```

Open http://localhost:3000.

### 4. Deploy to Vercel

Push to GitHub and connect the repo in Vercel, **or** run:

```bash
npx vercel
```

After the first deploy, set the env var:

- Vercel dashboard → your project → **Settings** → **Environment Variables**
- Add `DAPACHECKER_API_KEY` with your Bearer token
- Apply to: Production, Preview, Development
- Redeploy

## Usage

1. **Upload page** (`/`): drop a CSV, confirm the URL column, hit Start.
2. Watch each batch of 30 process in real time.
3. **Results page** (`/results`): filter by score thresholds, sort columns,
   search, and **Export** to get a CSV of whatever's currently filtered.

## CSV format

Any CSV with a header row works. Columns named `url`, `domain`, `website`,
`platform`, etc. are auto-detected. You can also pick the column manually.

Example:

```csv
url,notes
https://example.com,outreach list
medium.com,
https://www.bbc.com/news,priority
```

## Notes

- **Batch size** is fixed at 30 (works on Starter and Free plans). If you have
  the Growth plan and want 200/batch, change `BATCH_SIZE` in `app/page.jsx`.
- **History storage** is per-browser (localStorage). To share history across
  devices/teammates, swap `lib/storage.js` for a database-backed
  implementation (Vercel KV, Postgres, etc.).
- **Quota usage**: each batch counts as one of your monthly URL allowance.
  E.g., 300 unique URLs = 300 against your quota, not 10.

## Tech

Next.js 14 App Router · React 18 · Tailwind CSS · PapaParse · Lucide React.
