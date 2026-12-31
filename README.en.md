# Pulso Verde

[Versão em português](README.md)

> Alerts inform. The community takes action.

A web prototype developed as a team for an academic hackathon on the theme **Super El Niño: the challenge of the 21st century**. It combines gamification, environmental education and weather information to explore how communities can collectively prepare for extreme weather events.

**Status:** Hackathon MVP • Portuguese-language interface • Local demonstration

## Visual demo

![Pulso Verde dashboard showing the monthly campaign, missions and progress](docs/screenshots/dashboard.jpg)

| Annual calendar | Mobile alerts |
|---|---|
| [![Campaign calendar](docs/screenshots/calendario.jpg)](docs/screenshots/calendario.jpg) | <a href="docs/screenshots/mobile-alertas.jpg"><img src="docs/screenshots/mobile-alertas.jpg" alt="Fictional weather scenarios on mobile" width="200"></a> |

Screenshots of the locally running application with fictional data and a controlled date in April 2026. The alert screen explicitly shows a simulation. There is no validated public demo; follow the setup instructions below.

## About the project

Pulso Verde brings together monthly missions, awareness campaigns, points and community interaction screens in a mobile-first interface. The MVP explores recognizing community participation with digital badges and recycled-material bracelets.

### Features and current status

| Feature | Prototype implementation |
|---|---|
| Missions and gamification | Mission completion, points, monthly bonuses and progress; local demo persistence and self-reported completion via RPC in the experimental Supabase integration. |
| Calendar and achievements | Twelve campaigns per annual edition, the active month in São Paulo time, badges for two completed missions and milestones for 3, 6 and 12 completed campaigns. |
| Profile | Participant information, points and achievements. |
| Weather alerts | City-based indicative forecasts from Open-Meteo and fictional scenarios in separate modes, with experimental rules and explicit provenance. |
| Authentication | Credential-free demo entry and Supabase Auth (email and Google) in separate environments; experimental integration. |
| Feed and neighborhood ranking | Simulated posting, action confirmation and neighborhood rankings. |
| Donations and bracelet claims | Interface demonstrations only; no actual payments, shipments or receipts. |

**Important:** this MVP is not an official warning service or a production-ready platform. Weather indicators are experimental. Forecasts and simulations are never combined, and failed requests show unavailability instead of fictional data. Do not rely on the application for emergency decisions. Use fictional data only; do not enter real passwords, addresses or other personal information.

## Weather forecasts and scenarios

- **Open-Meteo forecast:** city-level queries for Brazilian cities (optional state qualifier). Displays the resolved location, forecast period, query time and indicators calculated from the first forecast day’s maximum and daily total, and consecutive sequences across the forecast. Ambiguous locations, failed requests and invalid data produce no indicators.
- **Simulations:** explicitly selected fictional examples, separate from forecasts even in copied text. Illustrative missions award fictional points only in demo mode.

Colors and thresholds are educational hackathon rules, not official criteria. Forecast sequences of precipitation or dry days do not diagnose flooding, landslides or drought. No generated indicator does not guarantee an absence of risk. Consult official warnings.

Technical API references: [Weather forecast](https://open-meteo.com/en/docs) and [Geocoding](https://open-meteo.com/en/docs/geocoding-api).

## Calendar and progress

- The active campaign follows São Paulo time (server time in Supabase, device clock in demo). Missed campaigns cannot be recovered and future campaigns are locked.
- Each monthly mission awards 10 points once per edition. Completing both awards a 5-point bonus and a badge.
- A new collection starts in January. Cumulative points remain; the calendar, completed missions and badges show the current year only. Daily streaks can cross the year boundary and expire after a full day without mission completion.
- Milestones count 3, 6 and 12 completed campaigns within the same edition (not necessarily consecutive). The bracelet color corresponds to the month when the milestone was reached. Claiming is illustrative, requires an unlocked milestone and does not collect addresses.
- Rankings and feeds remain fictional. In demo mode, extra simulation points do not count towards missions, badges or streaks. Completion is still self-reported.

## Technology stack

| Technology | Purpose |
|---|---|
| JavaScript and React 18 | Interface, components and state management |
| Vite 6 | Development environment and build |
| Tailwind CSS | Responsive styling |
| React Router v7 | Navigation and frontend route guards |
| Supabase Auth and PostgreSQL | Experimental authentication and persistence integration |
| Open-Meteo | Weather forecasts |
| localStorage | Local demo state |

## Architecture

- **Frontend:** React, protected routes and on-demand page loading; Context for authentication and gamification.
- **Demo:** versioned local persistence, with no real session or remote writes.
- **Experimental integrations:** separate weather and progress services; Supabase Auth, PostgreSQL RPCs and RLS policies for participant-level data access.

## Getting started

### Prerequisites

- Node.js 22 or later, as required by dependencies recorded in `package-lock.json`.
- npm and Git.

```bash
git clone https://github.com/christiancode26/Pulso_verde-Hackathon.git
cd Pulso_verde-Hackathon
npm ci
npm run dev
```

Open the address shown by Vite (usually `http://localhost:5173`).

### Demo mode (recommended)

1. Start the project without configuring Supabase environment variables.
2. On the login screen, select **Entrar como Lucas Mendes (Demonstração)**.
3. Explore the navigation, missions, calendar and other flows with fictional data.

Local mode does not provide real authentication and displays no login, registration or Google forms. Only the demo marker and fictional progress are stored. The demo starts at zero and stores annual progress in a new versioned local key without importing old counters that lacked a year. Previous fictional progress resets; Supabase data is not deleted.

### Supabase integration (experimental)

The [`.env.example`](.env.example) file documents `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. The [Supabase guide](supabase/README.md) explains isolated setup: [SQL schema](supabase/schema.sql) → [integrity migration](supabase/migrations/20261231_harden_integrity.sql) → [annual campaign migration](supabase/migrations/20261231160000_annual_campaigns.sql) → [seed data](supabase/seed.sql).

Incomplete or invalid settings block entry instead of falling back to demo mode. With Supabase configured, only a session issued by the SDK grants route access. Registration requiring confirmation does not sign in the user until they enter with their account.

If exploring the integration, use only an isolated test environment with fictional data and a public client key. Never put service keys or secrets in `VITE_*` variables. The migration revokes direct client writes, restricts access to personal records to their owner using RLS, and calculates points, bonuses and streaks in the database. It does not verify physical actions. Feed, donation and claim flows remain illustrative and do not write data. The catalog is reused every year; completion is restricted to the active month and year in the database, with unique bonuses and badges per edition.

**Do not apply the migration directly to an existing database:** the migrations stop on unreconciled history, accounts without profiles, duplicates, custom policies, and incompatible legacy dates or badges. Back up and review data before adopting it. Integration must be validated in a Supabase test environment before deployment with real users.

### Build and preview

```bash
npm test
npm run build
npm run preview
```

Node.js tests cover authentication mode separation, demo sessions, legacy-key cleanup, forecast validation, weather scenarios, the annual calendar, streaks, milestones, and progress RPC responses. The [SQL tests](supabase/tests/) check RLS, privileges, constraints, monthly availability, annual history and awards in an isolated database. They do not replace integration testing against live Supabase and Open-Meteo services.

See the [validation report and deployment checklist (Portuguese)](docs/validacao.md) for results, limitations and reproducible checks.

Local preview is intended to check the build; it does not represent a validated public deployment.

## Repository structure

```text
src/
├── components/   # Reusable components
├── context/      # Authentication and gamification state
├── data/         # Mission catalog and simulated alerts
├── lib/          # Supabase client
├── pages/        # Prototype screens and flows
├── services/     # Weather and progress integrations
└── theme/        # Monthly colors and campaigns
docs/             # Validation and screenshots
supabase/         # Schema, migrations, seeds and SQL tests
fotos/            # Project records
```

- [Hackathon context and requirements (Portuguese)](CONTEXT.md)
- [Prompts used during development (Portuguese)](PROMPTS_ANTIGRAVITY.md)
- [Project records](fotos/)

These materials preserve the original concept; they do not imply that all requirements were implemented.

## Technical roadmap

- Validate authentication in a Supabase test environment (including email confirmation and OAuth), following separation of demo entry and real sessions.
- Validate Open-Meteo requests under real network conditions and maintain the separation of forecasts and simulations.
- Validate the integrity migration and RLS policies in an isolated Supabase project; reconcile legacy history before using it in existing databases.
- Validate the annual calendar and updated RPCs with real sessions and concurrent tests in an isolated environment; keep the ranking illustrative until it has a dedicated integration.
- Automate browser regressions in CI and validate a safe public demonstration.

## Team and contributions

Developed collaboratively during the hackathon:

| Team member | Main contribution |
|---|---|
| [Christian Rodrigues dos Santos](https://github.com/christiancode26) | Lead developer of the prototype. |
| Victor Otavio Marques Garcia do Nascimento | Led the project's ideation and definition of its proposals. |

## Copyright

Developed for an academic hackathon. All rights reserved by the authors.
