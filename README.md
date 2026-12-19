# Intelligence Engine

[![CI](https://github.com/coolbug9860/Intelligence-Engine/actions/workflows/ci.yml/badge.svg)](https://github.com/coolbug9860/Intelligence-Engine/actions/workflows/ci.yml)

Intelligence Engine helps market researchers decide which report topics deserve a closer look. It combines news and public records with AI suggestions, checks source references and ranks potential topics for editorial review.

For example, a factory expansion might suggest a report on industrial robotics. A researcher can inspect the original announcement, check its date and decide whether the event merits a wider study. One expansion alone cannot establish market growth.

## Try the evidence check offline

With Node.js 24 and Git, run the following in a terminal. This example uses synthetic records and the same [evidence resolver](src/services/evidence.ts) as the application. It needs no npm install, account or API key.

```sh
git clone https://github.com/coolbug9860/Intelligence-Engine.git
cd Intelligence-Engine
node examples/evidence.mjs
```

Expected output

```text
Matched A1 to https://bulletin.test/factory
Rejected A2 and caught an entirely unmatched batch.
```

The [example](examples/evidence.mjs) supplies two suggestions and one source. A1 gets its URL and date from the source record even when the suggestion contains a conflicting URL. A2 has no matching record. If every suggestion fails, the resolver raises an error. Matching a record does not verify the underlying claim.

## Run the dashboard locally

Use Node.js 24 with npm. From the cloned directory, run `npm ci`. Copy [.env.example](.env.example) to `.env` in the project root. On Windows PowerShell use `Copy-Item .env.example .env`. On macOS or Linux use `cp .env.example .env`.

| Variable | Local setting |
| --- | --- |
| `KAISO_USERNAME`, `KAISO_PASSWORD` | Choose a username and a unique password for the dashboard. |
| `GEMINI_API_KEY` | Supply your own key for AI analysis. |
| `ALLOWED_ORIGIN` | Use `http://localhost:8080` for the URL below. |
| `MEMORY_FILE_PATH` | Set to `./kaiso-memory.json` for local history, especially on Windows. |

Leave unused provider credentials empty. Live analysis contacts external services and may consume paid quota. Keep keys in the server environment and use non-confidential data for trials. The server listens on all interfaces, so use a trusted network and restrict inbound connections.

```sh
npm run build
npm start
```

Open [the dashboard](http://localhost:8080) and sign in with your chosen credentials. Rebuild after changing frontend code. If a browser request is blocked, check that the browser origin matches `ALLOWED_ORIGIN` including the port, then restart the server.

## How recommendations are produced

| Stage | What to inspect |
| --- | --- |
| Collection | [Express server](server.ts) coordinates feeds and public records such as SEC filings and procurement notices. Coverage depends on provider availability and credentials. |
| Topic generation | [Gemini integration](src/services/geminiService.ts) proposes research topics. [Evidence checks](src/services/evidence.ts) link proposals to dated records from the run. |
| Prioritisation | [Orchestrator](src/services/intelligenceOrchestrator.ts) coordinates scoring, freshness and deduplication. [Action classification](src/services/actionClassificationEngine.ts) helps editors prioritise review. |
| Editorial review | Inspect the original source before publishing. The dashboard supports research briefs and [Word export](src/services/briefExportServer.ts). |

## Development

Run `npm run lint` for TypeScript checks, `npm test` for Vitest and `npm run build` for production bundles. See [contributing](CONTRIBUTING.md) for a focused first test and [merged changes](https://github.com/coolbug9860/Intelligence-Engine/pulls?q=is%3Apr+is%3Amerged) for project history.
