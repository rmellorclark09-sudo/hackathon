# Credos

Verify once, decide locally. Hackathon prototype (Hacks of Kindness, Sydney, Dec 2026) to cut repeated credentialling paperwork for rural and locum doctors.

Read `AGENTS.md` first: idea, constraints, stack, file structure and conventions.

## Layout

- `data/` synthetic register, requirements by location, sample doctors
- `scripts/` Python tools that build and query `data/`
- `src/` Next.js app (doctor view, hospital view, API routes)
- `docs/` research and pitch material

Each folder has a README saying what belongs there.

## Setup

Needs Node 20 or later.

```
npm install
cp .env.example .env.local   # optional; mocks are used when keys are missing
npm run dev                  # http://localhost:3000
```

Other commands: `npm run build`, `npm run typecheck`.
