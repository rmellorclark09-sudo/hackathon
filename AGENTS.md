# Credos

Credos is a hackathon prototype (Hacks of Kindness, Sydney, Dec 2026) that cuts the repeated credentialling paperwork Australian rural and locum doctors face at every new hospital.

This file is the briefing for any coding agent working in this repo. Keep it current: when a decision changes, update this file in the same commit.

## The idea in one line

Verify once, decide locally.

Credentialling bundles two different things:

- **Verification** has one right answer nationally (is registration current, is the degree real, is indemnity in force, is there anything adverse). Credos checks these once, at the source, and shows the evidence with a source and a timestamp.
- **Scope of clinical practice** depends on the site (its theatre, staffing, backup). That decision stays with the local health service. Credos never makes it; it tees it up.

The hospital signatory stays the accountable party. Credos gives them evidence they can defend, not a request to trust another hospital.

## Constraints

- **Hackathon build.** Everything must be demonstrable in hours. Prefer the simplest thing that shows the flow end to end. No auth providers, queues, migrations or infra unless the demo needs them.
- **Synthetic data only.** No real practitioners, no scraping the Ahpra register, no real hospital systems.
- **Label anything simulated.** Every mocked source check or integration shows "Simulated" in the UI. Never present a mock as live.
- **Mobile first.** Design for a 390px-wide screen, then let it scale up.

## Demo flow (what the scaffold must support)

1. **Doctor profile.** One profile per doctor. Each credential (registration, qualifications, indemnity, checks) shows a status, its source and when it was last checked.
2. **Requirements by location.** Pick a health service and see which rules apply to this doctor there, and which ones the profile already satisfies.
3. **Hospital view.** A credentialling officer sees a queue of doctors, opens a credential file, inspects a source check, and is left with the one thing only they can decide: scope at their site.
4. **Reliance score.** Each verified item carries a typed judgment with a probability (from Jev), so the officer sees how much weight a check can bear.

Hospital-side screens, in order: Queue, Credential file, Source check, Local decision.

## Stack

| Layer | Choice | Notes |
|---|---|---|
| Front end and API | Next.js (App Router) + TypeScript + Tailwind | One app, doctor view and hospital view. API routes read the JSON in `data/`. |
| Data | Static JSON files in `data/` | No database for the demo. |
| Research and retrieval | Exa | Pulls real credentialling requirements per health service. |
| Scoring | Jev (TypeSafe System One) | Typed judgments: `noul`, `choice`, `score`. Jev does not generate text or code. |
| Automation | Autohand | Builds the repo; also the form-filling step if we get to it. |
| Hosting | Vercel | |

The framework row is a default, not a team decision yet. If the team picks something else, change this table before scaffolding.

## Target file structure

```
.
├── AGENTS.md
├── README.md
├── .env.example            # key names only, no values
├── .gitignore              # includes .env* and .autohand/settings.local.json
├── .autohand/
│   └── skills/             # shared skills (TypeSafe/Jev skill lives here)
├── data/
│   ├── register/           # mock practitioner register + schema
│   ├── requirements/       # rules by location
│   └── samples/            # sample doctor facts for demos and tests
├── scripts/                # Python generators and search tools for data/
├── src/
│   ├── app/
│   │   ├── page.tsx        # landing: choose doctor view or hospital view
│   │   ├── doctor/         # doctor profile
│   │   ├── hospital/       # queue, credential file, source check, local decision
│   │   └── api/            # practitioners, requirements, checks, score
│   ├── components/         # shared UI (status tick, source badge, timestamp, "Simulated" label)
│   ├── lib/
│   │   ├── data/           # typed loaders for data/
│   │   ├── exa.ts          # Exa client
│   │   ├── jev.ts          # Jev client
│   │   └── types.ts        # Practitioner, Credential, Location, Rule, Check
│   └── styles/             # design tokens
└── docs/                   # research notes, sources, pitch material
```

Scaffold empty folders with a short `README.md` saying what belongs there, so the structure survives the first commit.

## Data we already have

These were built before the repo existed and will be dropped into `data/` and `scripts/`. Do not regenerate or rename them; write loaders around them.

- **Mock practitioner register:** `ahpra_mock_register.xml` and `ahpra_mock_register.xsd`. 60 synthetic practitioners. Unique key is `Practitioner/RegistrationNumber` (three letters plus ten digits, e.g. `MED0009000001`). The first 16 records are hand-built demo cases marked with a `mockScenario` attribute (clean rural generalist, conditions, suspension, limited registration, lapsed expiry and so on). Dates are ISO. Element names are our own, so keep a thin mapping layer.
- **Register tools:** `register_search.py` (`get`, `search`, `serve`) and `generate_mock_register.py`.
- **Requirements by location:** `credos_requirements.json`. Rules per health service, keyed by `location_id` (e.g. `WA-WACHS`, `QLD-CQHHS`, `NSW-WNSWLHD`), each with `rule_id`, `status`, `evidence` (how well sourced the rule is) and `applies_group` (`all`, `senior`, `locum_jmo`, `gp`). Rules join to the register on registration number via the doctor's facts.
- **Requirements tools:** `build_requirements.py` and `requirements_search.py` (`locations`, `rules`, `compare`, `check --facts`).
- **Sample doctor:** `sample_doctor.json`, synthetic and built to trip several rules.

The front end reads JSON. Convert the register XML to JSON once in a script and commit the output.

## Design

Clean, calm, trustworthy. Light blue and white.

- Background `#FAFAFA`; cards and panels `#FFFFFF`; border `#DCE7F2`
- Text `#0F2A43`; link and primary `#1A63C4`, hover `#124A96`
- Fonts: Inter for body, Space Grotesk for headings
- Trust signals come first: source name, timestamp and status on every verified item

## Integrations and secrets

- Keys come from environment variables. List their names in `.env.example`; never commit values.
- Wrap each external service in one file under `src/lib/` behind a small typed function, with a mock fallback when the key is missing so the app always runs locally.
- Jev: one request per item; several typed questions can share one `state`. Use the TypeSafe skill in `.autohand/skills/` for correct call shapes.

## Conventions

- TypeScript strict. Australian English in UI copy ("credentialling", "organisation").
- "Ahpra" is written that way in copy.
- Small commits on short-lived branches; several people and agents work in this repo at once. Stay inside the folder your task names and say so if a change needs to cross into another.
- Do not add dependencies without a reason stated in the commit message.

## Out of scope for the hackathon

SSO into hospital systems, real Ahpra or Provider Connect Australia integration, legal reliance agreements, continuous monitoring. Each gets one line on a "what's next" slide, nothing in code.

## First task

Scaffold the file structure above with a running Next.js app: landing page, empty doctor and hospital routes, design tokens applied, typed stubs in `src/lib/`, `.env.example`, `.gitignore`, and a README with setup and run commands. No feature logic yet.

## Commands

- Install: `npm install`
- Dev server: `npm run dev` (http://localhost:3000)
- Build: `npm run build`
- Type check: `npm run typecheck`
- Lint and test: not set up yet.

## Decisions log

- 2026-12-05: Focus on nationally uniform checks; local scope decisions stay local.
- 2026-12-05: Synthetic data only; simulated checks are labelled in the UI.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
