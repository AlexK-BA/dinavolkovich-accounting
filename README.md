# FINBIZ CENTRUM — finbizcentrum.pl

Website of FINBIZ CENTRUM (accounting office, Warsaw) with tax calculators for JDG, JDG + VAT and sp. z o.o.

Stack: Vite + React 18 + TypeScript + Tailwind/shadcn. Hosted on GitHub Pages (custom domain via `CNAME`).

## Run locally

```sh
npm ci
npm run dev        # http://localhost:8080
npm test           # calculator tests
npm run lint
npm run typecheck
npm run build
```

For a sandbox/preview host add it to `VITE_ALLOWED_HOSTS=host1,host2`.

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`: `npm ci`, tests, build, publish to GitHub Pages. Pull requests run `validate-site.yml` (lint, typecheck, tests, build) — keep them green before merging.

`npm run build` also runs `scripts/static-pages.mjs`: it writes a real HTML file for each service and legal page, because GitHub Pages answers 404 for addresses without a file. A new page goes into that script and `public/sitemap.xml`; a test compares the two.

## Tax parameters — yearly update

All rates live in `src/lib/taxParams.ts` (one object per year, each with sources and `verifiedAt`). The calculator engine is `src/lib/taxCalculatorV2.ts`; reference tests are in `src/test/taxCalculatorV2.test.ts`.

| When | What to update | Source |
| --- | --- | --- |
| September | Minimum wage for next year → preferential ZUS, minimum health contribution | Dz.U. (rozporządzenie RM) |
| November | Forecast average wage → full ZUS | Monitor Polski (obwieszczenie MRPiPS) |
| Mid-December | Liniowy health deduction cap | Monitor Polski (obwieszczenie MF) |
| Late January | Ryczałt health contribution (GUS Q4 average wage) | ZUS / GUS |
| Any time | PIT scale, VAT limit, ryczałt rules | Dziennik Ustaw |

Set `preliminary: true` (and add a line to `pendingNotes`) for any value not yet officially announced; the UI and PDF then show a warning. Update the tests and the static texts in `index.html` and `public/llms.txt` together with the parameters.

### Open items for 2027

- Ryczałt health contribution 2027 — waiting for GUS (2026 amounts used meanwhile).
- Liniowy health deduction cap 2027 — waiting for MF (14 100 zł used meanwhile).
- Corporate e-mail address will replace `finbiz.office@gmail.com` (form, footer, calculator, PDF, `index.html`, `llms.txt`).
