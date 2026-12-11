# CareerPath AI

Discover Your Potential. Explore Your Future.

## Status

| Area | Status |
|---|---|
| Landing page (public) | Built |
| Sign in, create account, remember me, sign out | Built (demo, browser-only) |
| Sign-up fields: class, stream, state, language, interests, optional marks | Built |
| Dashboard: profile summary, completeness, interests, edit profile | Built |
| Delete account | Built |
| Sidebar navigation, header, mobile menu | Built |
| Light and dark mode | Built |
| Page transitions | Built |
| "Coming soon" information page for each planned feature | Built |
| Forgot password | Shows a notice. Needs an email service. |
| Google sign-in | Not built. Needs a backend auth provider. |
| AI career counsellor (one question at a time, report, save, print) | Built. Needs the backend and an OpenAI key. Falls back to a labelled demo mode. |
| Explore Careers: search, filters, sort, favourites, comparison (up to 3), detail pages | Built. Contains **15 draft profiles** of the 1,500 target. |
| Find Your College: 6,788 records from the supplied file, search, filters, profile matches with reasons, comparison (up to 3), favourites, detail pages | Built. Data limits below. |
| Exams & Opportunities: 92 entries from the supplied file, search, filters, detail pages, general preparation checklist, favourites | Built. Most official details are not in the file. |
| My Career Roadmap: pathways per career, timeline, tick-off milestones, saved progress, print | Built. Generated from career records; not personal advice. |
| Saved items page, help and feedback | Planned. Each has an information page. |

Planned features are defined in `js/features.js`. Change a feature's `status`
to `'live'` once its page is built, and the "Soon" tags and badges update.

## Run locally

The app needs the Node backend. It serves the pages and keeps the OpenAI key on the server.
Requires Node.js 18.17 or newer.

```bash
cd careerpath-ai/backend
npm install
cp .env.example .env        # then edit .env and set OPENAI_API_KEY
npm run dev
```

Open http://localhost:3000. The landing page is the home page.

Do not open the HTML files directly from disk. The counsellor needs the backend,
and sign-up needs `crypto.subtle`, which browsers only allow on `localhost` or HTTPS.

Without a key, or with the backend stopped, the counsellor runs in **demo mode**.
Demo mode asks six scripted questions and clearly says that it cannot create a report.

## Backend

`backend/server.js` does three things:

- Serves only the whitelisted pages and the `css/`, `js/` and `assets/` folders.
  Backend files and `.env` are never served.
- Exposes `GET /api/health` and `POST /api/counsellor/turn`.
- Calls OpenAI with `OPENAI_API_KEY` from the environment. The browser never sees the key.

The turn endpoint validates every message and limits length and count. It is
rate-limited to 20 requests per minute per IP. The model is set with
`OPENAI_MODEL` (default `gpt-4o-mini`). Replies are requested as structured JSON
against a schema, so the page gets a clean reply, suggestions, and a report when
the assessment is complete.

Note: the in-memory rate limit suits a single-server demo. Use a shared store
or a gateway limit in production.

## Pages

| File | Purpose | Sign-in required |
|---|---|---|
| `landing.html` | Public home page | No |
| `index.html` | Sign in and create account | No |
| `dashboard.html` | Personal overview and profile | Yes |
| `ai-counsellor.html` | AI career counsellor | Yes |
| `careers.html` | Explore Careers list, search and comparison | Yes |
| `career-details.html?id=<id>` | Full profile for one career | Yes |
| `colleges.html` | Find Your College list, filters, matches, comparison | Yes |
| `college-details.html?id=<id>` | Full profile for one college record | Yes |
| `exams.html` | Exams & Opportunities list | Yes |
| `exam-details.html?id=<id>` | One exam, with available and missing details | Yes |
| `roadmap.html` | My Career Roadmap (optional `?career=<id>`) | Yes |
| `coming-soon.html?feature=<key>` | Information page for planned features | Yes |

## Project structure

```
careerpath-ai/
├── landing.html          Public landing page
├── index.html            Sign in and registration
├── dashboard.html        Dashboard (uses the shared shell)
├── coming-soon.html      Feature information page
├── ai-counsellor.html    AI career counsellor
├── careers.html          Explore Careers
├── career-details.html   Career profile page
├── colleges.html         Find Your College
├── college-details.html  College profile page
├── data/
│   ├── careers.json      Career database (draft seed: 15 profiles)
│   ├── colleges.json     College dataset as supplied (unchanged)
│   └── exams.json        Exam dataset as supplied (unchanged)
├── scripts/
│   ├── validate-careers.js  Checks the career dataset and prints honest counts
│   ├── validate-colleges.js Imports the college dataset and prints the summary
│   └── validate-exams.js    Imports the exam dataset and prints the summary
├── backend/
│   ├── server.js         Static serving, AI proxy, validation, rate limit
│   ├── package.json
│   └── .env.example      Copy to .env and add your key
├── css/
│   ├── style.css         Theme variables, components, forms, auth and dashboard styles
│   ├── layout.css        App shell, sidebar, header, landing, transitions
│   ├── counsellor.css    Chat, report and print styles
│   ├── careers.css       Career list, comparison and detail styles
│   ├── colleges.css      College score bars, flags and detail layout
│   ├── exams.css         Exam chips, checklist and detail layout
│   └── roadmap.css       Pathway tabs, timeline and milestones
├── js/
│   ├── auth.js           Demo authentication (replaceable with a real backend)
│   ├── features.js       Feature registry: titles, status, summaries
│   ├── nav.js            Shared shell: sidebar, header, auth guard, transitions
│   ├── app.js            Shared UI helpers: toasts, theme, validation
│   ├── landing.js        Landing page logic
│   ├── index.js          Sign-in and registration logic
│   ├── dashboard.js      Dashboard logic
│   ├── ai-counsellor.js  Counsellor chat, modes, reports
│   ├── career-validator.js  Dataset checks (works in browser and Node)
│   ├── favourites.js     Saved items per student (careers now; colleges and exams later)
│   ├── careers.js        Explore Careers list page
│   ├── career-details.js Career profile page
│   ├── college-data.js   College import, cleaning, duplicate handling, profile matching
│   ├── exam-data.js      Exam import, flattening, classification, duplicate flags
│   ├── exams.js          Exams list page
│   ├── exam-details.js   Exam detail page and preparation checklist
│   ├── roadmap-builder.js  Turns a career record into pathways and milestones
│   └── roadmap.js        My Career Roadmap page
│   ├── colleges.js       Find Your College list page
│   └── college-details.js College profile page
│   └── coming-soon.js    Feature information page logic
└── assets/               Logo and images (empty for now)
```

## Adding a new page to the shell

1. Copy the markup pattern from `dashboard.html`: an `<aside id="sidebar">`,
   a `<div id="headerMount">`, and a `<main class="page-main">`.
2. Load the scripts in this order: `auth.js`, `app.js`, `features.js`, `nav.js`, then your page script.
3. Call `Nav.init({ requireAuth: true, title, subtitle })` at the start of your page script and return if it returns `null`.

## Security notes

- Accounts live in `localStorage` in this browser only. Clearing site data deletes them.
- Passwords are hashed with SHA-256 before storage. A client-side hash is not secure authentication.
- Do not enter real personal data while this is in demo mode.

## Career database

`careers.json` is a JSON array. Each record has these fields:

- Required text: `id`, `name`, `category`, `industry`, `description`, `entry_level`
- Required lists: `streams`, `interests`, `required_qualifications`, `school_subjects`, `ug_options`, `entrance_exams`, `skills`, `career_progression`, `employment_sectors`, `higher_education`, `official_resources`, `related_careers`
- Optional lists (used for "complete" profiles): `pg_options`, `government_jobs`
- `review_status`: `"draft"` or `"reviewed"`. New records start as `"draft"`.

`official_resources` entries have a `label` and a `url`. Use `"url": null` when the
source is a search instruction rather than a page. URLs must start with `https://`.

Check the dataset after every change:

```bash
node scripts/validate-careers.js
```

The script exits with an error if any record is invalid and reports the real
counts: valid, complete, draft, and progress toward 1,500. The page shows the
same counts. Do not add placeholder or invented records to raise the number.

**Status of the seed data:** the 15 profiles were written by hand from general
knowledge. They have not been checked against official sources. The official
links have not been opened or verified. Check every record before it is marked
`"reviewed"`.

## College dataset

`colleges.json` is the file as supplied: 6,788 records with 12 fields. It is
not edited. All cleaning happens in `js/college-data.js` when the page loads.

**What the importer does**
- Maps source column names to canonical fields through `FIELD_MAP`. A future
  file with different column names only needs this map changed.
- Turns `"--"` and blank values into "Information not available". No value is invented.
- Converts fee strings such as `"75,116"` into numbers. The fee period is not in the file, so fees are labelled "as stated".
- Removes exact duplicate rows and counts them. Currently there are none.
- Keeps rows that share name, state and stream but have conflicting values, and flags them. The dataset has 26 such groups (53 records). The app does not decide which value is correct.
- Gives each record a stable, unique id.

**What the data does not contain**
District, city, college type, university affiliation, website, contact,
entrance exams, eligibility, admission procedure and accreditation are not in
the file. The app shows "Information not available" for them. The master
prompt asks for these fields, so a richer dataset is needed for them to appear.

**Counts.** A college that teaches several streams has one record per stream.
Grouping by name and state gives about 3,407 institutions. That grouping is
approximate, because two different institutions can share a name.

**Data quality to know about.** The file includes entries that look like coaching
centres as well as colleges (for example, "SPC Education Center" under Science).
It also has very high or very low fee values (143 rows are flagged as unusual).
Review these with the source before presenting the data as authoritative.

**Profile matching.** "Matches for my profile" uses the stream and state from the
student's profile. The mapping from school stream to dataset stream is
`STREAM_GROUPS` in `js/college-data.js`. It is a starting guess and a product
decision, so edit it with your team. Matches are ranked by state first, then
rating. These are not admission predictions.

**Check the dataset:**

```bash
node scripts/validate-colleges.js
```

## Exam dataset

`exams.json` is the file as supplied. It is nested by section and has
92 entries. Every entry has a name, a description and a difficulty rating.
Region, subjects and focus are present for many entries. Nothing else is in the file.

**What the importer does**
- Flattens the sections into one list and keeps each entry's section label.
- Classifies each entry as an exam, test, certification, qualification, award,
  proficiency test or recruitment exam. This classification is ours, not the
  file's. Edit `KIND_BY_NAME` in `js/exam-data.js` to change it.
- Marks an entry as India-based when its region says India. The file has no
  other location data.
- Flags same-name entries. Currently "CISSP" appears twice with different focus areas.
- Keeps the difficulty rating, labelled "dataset rating, not official".

**What is missing**
Conducting authority, eligibility, age requirements, syllabus, exam pattern,
selection procedure, application procedure, documents, official website, and
last-verified date. The detail page shows each one as "Information not available".
The file also does not say which exams are current, changed or discontinued.
That needs a verified source for each exam.

**Scope.** Many entries are outside India (USMLE, Gaokao, Abitur, and others),
and some are scholarships or fellowships rather than exams. The file is broader
than a guide for Indian students, so the "Where it is held" filter is there to narrow it.

**General checklist.** The preparation checklist on each detail page uses seven
steps that apply to most exams. It does not give exam-specific dates or syllabus.
Progress is saved per student in this browser.

**Check the dataset:**

```bash
node scripts/validate-exams.js
```

## Career roadmap

`roadmap.html` builds pathways from each career record in `careers.json`.

- Each undergraduate option in the career profile becomes its own pathway (up to three).
  A government route is added when the profile lists government jobs.
- Stages are: school foundation, entry requirements, entrance exams, undergraduate study,
  postgraduate study, skills, and career start. A stage with no data is left out.
- Entrance exams link to the exam page when the name matches the exam dataset.
- A "You are here" tag uses the qualification on the student's profile.
- Notes flag draft careers, and a stream on the profile that the career does not list.

**Limits.** Pathways reflect the career records, which are drafts. The roadmap is not
personal advice. Progress is saved per pathway in this browser, so ticking milestones
on one pathway does not count toward another.

## Known limitations

- Counsellor chats and saved reports are stored in this browser only.
- Print / save as PDF uses the browser's print dialog, not a generated PDF file.
- The counsellor has not been tested against a live OpenAI key. Run it once with your key and check the reports before relying on them.
- Accounts are demo-only, as described above.

## Next

Next planned features: a combined Saved Items page (careers, colleges, exams and
roadmaps in one place), and Help & Feedback. Careers, colleges and exams can
grow in batches as data is reviewed and official details are verified.
