# Contributing to Intelligence Engine

## Reproduce a problem

Start with the [offline example](examples/evidence.mjs). For a dashboard issue, include the Node version, operating system, command, expected result and actual result. Use synthetic inputs. Remove tokens, cookies, customer data and private research from screenshots and logs.

For a ranking problem, include the source date and explain which two topics you expected to rank differently. For a connector problem, provide a minimal, redacted sample response. Keep sensitive security reports out of public issues.

## Test a change

After `npm ci`, run a focused test first. For example, to check conflicting or missing source metadata, use the following commands.

```sh
npm test -- src/services/evidence.test.ts
npm run lint
npm test
npm run build
```

Keep automated tests independent of live services. Use fixed dates and mocked provider responses. When changing a connector, cover a valid record, a missing field and an unavailable provider. When changing evidence matching, test a mixed batch and an entirely unmatched batch.

## Open a pull request

Explain the user-facing impact, link any related issue and list the checks you ran. Identify any checks you skipped. Include a redacted before-and-after example for ranking changes. Document new settings in `.env.example` with blank credentials.
