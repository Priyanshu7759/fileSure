# Tarangini Intelligence: A Company's Story

A client-side web app that turns raw company filing records into a one-minute business story: year-by-year results, a timeline, and a list of data-quality issues to verify.

The company, its directors, loans, share capital and every figure are **fictional**. They are sample data for the FileSure take-home assignment (filesure.in).

**Live demo:** https://tarangini-intelligence.vercel.app

## Features

- **Overview**: four KPI tiles (revenue, profit, margin, detected issues) that follow the selected financial year, a revenue and profit chart, a deterministic company story, a company timeline and a data-quality summary.
- **Financial performance**: revenue and profit trend charts, a profit-margin line, year-over-year revenue growth and profit change, and a year-by-year records table. Missing years appear as gaps, never zeros.
- **Filings and events**: a searchable, form-filterable register with a sortable filing-date column. Each filing opens in a dialog that shows the normalised values and the untouched original record. A timeline tab sits alongside.
- **Data quality**: every issue has severity, title, explanation, source filing IDs, the detection rule that raised it, and the recommended verification step. Filters for Critical, High, Medium and Informational; issues expand in place. A "detection rules applied" list is generated from the checks that actually ran.
- **Company profile**: incorporation, share capital, board history, share allotments, loans, latest shareholder count and the method notes.
- **Company selector and file upload**: load your own filings JSON in the browser. Malformed JSON, unsupported units and invalid dates are reported without crashing the app.
- Responsive layout: fixed sidebar on large screens, drawer on small screens (Escape and backdrop close it). No page-level horizontal overflow on mobile; the filing register shows cards on mobile.

## Data processing

All processing is pure client-side JavaScript in `src/processing/`. The UI reads only the resulting model.

| Stage | Module | What it does |
| --- | --- | --- |
| Parse | `parseSource.js` | Turns text into JSON, returns a message for malformed input |
| Shape check | `companyModel.js` | Requires a JSON object with a `filings` array |
| Normalise | `normalize.js` | Per filing: financial year, revenue and profit in INR lakh, ISO date, unit, revised flag. Keeps the raw object |
| Duplicates | `validation.js` | Groups by filing ID. Identical content (after date normalisation) is an exact duplicate: the first copy is counted, later copies are excluded. Different content is a conflict: all copies are excluded |
| Series | `financialSeries.js` | One entry per fiscal year across the reported span. Revised filings supersede originals. Unexplained multiple accounts for one year are a conflict, not a guess |
| Analysis | `analysis.js` | Missing years, revisions, revenue decline and rebound, net losses, non-lakh units, loan chronology |
| Timeline | `timeline.js` | Dated events with type (milestone, financial, management, warning) and director history |
| Story | `narrative/buildStory.js` | Seven sections. Reported facts and analytical observations are separate; each line lists its filing IDs |

### Unit normalisation

- Rupees: divided by 100,000 to get lakh.
- Lakh: used as provided.
- Crores: multiplied by 100 to get lakh.

### Decisions on the sample data

- **S1081** appears twice with identical content. The dates are `29/10/2019` (day-first) and `2019-10-29`. Both resolve to the same ISO date, so the second copy is excluded and the year is counted once.
- **FY 2021-22** has an original (S1166, superseded) and a revised filing (S1171). The revised figures (revenue 412.9, profit 29.8 lakh) are used. The original is kept and shown beneath the year.
- **FY 2020-21** has no accounts filing. It is shown as missing. No figures are estimated, and the following year gets no growth comparison.
- **FY 2022-23** (S1204) is reported in crores (6.38 crore revenue = 638 lakh). **FY 2023-24** (S1239) is 8.91 lakh. The decline of 98.6% is flagged as a potential anomaly. The text says the unit, source filing and financial statements need verification before conclusions are drawn.
- **FY 2024-25** (S1266) revenue of 1,124.6 lakh against 8.91 lakh the year before is flagged as an unusual rebound. The app notes that one hypothesis to test is a unit error on S1239. It does not state this as a finding.
- **Loan chronology**: repayment S1190 (30 Jun 2019) is dated before registration S1102 (20 Jan 2020), same lender and amount. This is flagged for manual verification. The app states that the match is on lender and amount only and assumes no wrongdoing.
- **Director changes**: Arvind Rao left and Farah Khan joined on 2 Dec 2020 (S1130, S1131). Both appear in the timeline.

### Detection rules

The data-quality checks are reusable functions in `src/processing/validation.js` and `analysis.js`. Each finding carries the rule that raised it. Current checks:

- Invalid dates (not a real calendar date, or an unsupported format)
- Duplicate filing IDs (exact and conflicting)
- Missing required fields per form
- Unsupported financial units
- Missing financial years inside the reported span
- Conflicting accounts for one year
- Unusual financial movements: revenue decline at or below -50%, rebound above +100% after a decline, rapid growth above +100%, net losses, very large values (above INR 10,000 crore, usually a unit error)
- Non-numeric values, negative revenue, invalid financial year labels, unknown form types

## Getting started

Requirements: Node.js `^20.19.0 || >=22.12.0` (declared in `package.json` `engines`, required by Vite 8). Google Chrome or Microsoft Edge is needed only for the end-to-end test.

```bash
npm install
npm run dev       # development server, http://localhost:5173
npm test          # unit tests (vitest): processing logic
npm run build     # production build into dist/
npm run preview   # serve the production build locally
npm run test:e2e  # builds, serves dist/, and drives Chrome through every route
```

For the end-to-end test, set `CHROME_PATH` if Chrome is not in a standard install location:

```powershell
$env:CHROME_PATH = "C:\Program Files\Google\Chrome\Application\chrome.exe"
npm run test:e2e
```

### Loading your own data

Open **Data quality** and choose a JSON file. The file must be an object with a `company` string and a `filings` array, in the same shape as `src/data/filings.json`. The file is read in the browser and is not uploaded anywhere. Use **Return to sample data** to go back.

## Project structure

```
src/
  App.jsx                    route and dataset wiring
  main.jsx                   entry point
  styles.css                 Tailwind theme and shared component classes
  data/filings.json          fictional sample data (unchanged)
  hooks/                     useCompanyData (datasets, upload), useHashRoute
  processing/                parsing, normalisation, validation, series, analysis, timeline
  narrative/buildStory.js    deterministic story generation
  utils/                     dates, fiscal years, financial maths, formatting
  components/
    layout/                  AppShell, Sidebar, CompanyHeader, navigation
    common/                  Badge, Card, KpiCard, ErrorPanel, FileSureMark, states
    charts/                  Recharts wrappers, tooltip, growth bars
    overview/                story sections, data-quality summary
    financials/              financial records table
    filings/                 filings table and detail dialog
    timeline/                timeline and legend
    quality/                 issue card
  pages/                     Overview, Financials, Filings, DataQuality, Profile
tests/
  processing.test.js         34 unit tests: sample values and edge cases (npm test)
  e2e/smoke.mjs              43 browser checks against the production build (npm run test:e2e)
  check-model.mjs            console dump of the model (debugging aid)
ai-chats/                    reserved for AI conversation exports
```

## Deploying to Vercel

1. Push the repository to GitHub.
2. In Vercel, choose **Add New Project** and import the repository.
3. Framework preset: **Vite**. Build command: `npm run build`. Output directory: `dist`. These are the defaults for a Vite project.
4. Deploy.

No environment variables are needed. Routing uses hash URLs (`#/overview`), so no rewrite rules are needed.

## Testing performed

- `npm test`: 34 tests pass. They cover unit conversion, percentage and margin maths, every sample-data expectation (values, duplicate, revision, missing year, decline, loan chronology, directors), and edge cases: empty array, missing revenue and profit, unsupported unit, duplicate IDs with conflicting content, invalid dates, negative profit, very large values, invalid fiscal year labels, conflicting accounts, malformed entries, malformed JSON, and non-array `filings`.
- `npm run build`: succeeds with no warnings.
- `npm run test:e2e`: 43 checks against the production bundle, in Chrome. Every route at desktop (1440px), tablet (768px) and mobile (390px) widths: no console errors and no page-level horizontal overflow. Interactions: KPIs change with the financial year selector (missing and revised years), sidebar navigation, filing search and form filter, the filing dialog opening and closing with Escape, issue filters and expansion, the mobile drawer. Upload: malformed JSON shows an error and keeps the sample; an empty filings array shows empty states; "Return to sample data" restores the sample.
- Unit and end-to-end suites were run on this machine (Windows, Chrome). They have not been run on macOS or Linux.

## Limitations

- The sample data is fictional and small (19 filings), so the analysis is illustrative. The thresholds in `analysis.js` (for example -50% decline, +100% rebound) are judgement calls and are documented in code and in the UI.
- Filing dates recognise only `YYYY-MM-DD` and `DD/MM/YYYY`. Other formats are reported as invalid.
- Only the three units in the brief (rupees, lakh, crore) are converted. Anything else is excluded and flagged.
- Each year uses one accounts figure. Where two accounts filings for a year conflict without a revision marker, the year is left blank and flagged, not resolved.
- The story describes what the filings say. It does not infer causes, and correlation in the data is not presented as causation.
- The app reads a single JSON file at a time. There is no backend, no authentication and no persistence beyond the current page session.
- Charts are rendered with Recharts in the browser; there is no server-side rendering.
