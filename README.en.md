# Pulso Verde

[Versão em português](README.md)

> Alerts inform. The community takes action.

A web prototype developed as a team for an academic hackathon on the theme **Super El Niño: the challenge of the 21st century**. It combines gamification, environmental education and weather information to explore how communities can collectively prepare for extreme weather events.

**Status:** Hackathon MVP • Portuguese-language interface • Local demonstration

## About the project

Pulso Verde brings together monthly missions, awareness campaigns, points and community interaction screens in a mobile-first interface. The MVP explores recognizing community participation with digital badges and recycled-material bracelets.

### Features and current status

| Feature | Prototype implementation |
|---|---|
| Missions and gamification | Mission completion, points, monthly bonuses and progress; local persistence and partial Supabase integration. |
| Calendar and achievements | Twelve campaigns, badges and recognition milestones. Illustrative data is used, with October fixed as the reference month in some screens. |
| Profile | Participant information, points and achievements. |
| Weather alerts | City-based forecasts from Open-Meteo, experimental risk rules and simulated data. |
| Authentication | Credential-free demo entry and Supabase Auth (email and Google) in separate environments; experimental integration. |
| Feed and neighborhood ranking | Simulated posting, action confirmation and neighborhood rankings. |
| Donations and bracelet claims | Interface demonstrations only; no actual payments, shipments or receipts. |

**Important:** this MVP is not an official warning service or a production-ready platform. Experimental weather signals may currently appear alongside simulated examples. Do not rely on the application for emergency decisions. Use fictional data only; do not enter real passwords, addresses or other personal information.

## Technology stack

| Technology | Purpose |
|---|---|
| JavaScript and React 18 | Interface, components and state management |
| Vite | Development environment and build |
| Tailwind CSS | Responsive styling |
| React Router v6 | Navigation and frontend route guards |
| Supabase Auth and PostgreSQL | Experimental authentication and persistence integration |
| Open-Meteo | Weather forecasts |
| localStorage | Local demo state |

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

Local mode does not provide real authentication and displays no login, registration or Google forms. Only the demo marker and fictional progress are stored. This update removes legacy local registration, session, profile and mission keys; previous demo progress will reset. Supabase data is not deleted.

### Supabase integration (experimental)

The [`.env.example`](.env.example) file documents `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. The [`supabase/`](supabase/) directory contains the [SQL schema](supabase/schema.sql) and [seed data](supabase/seed.sql).

Incomplete or invalid settings block entry instead of falling back to demo mode. With Supabase configured, only a session issued by the SDK grants route access. Registration requiring confirmation does not sign in the user until they enter with their account.

If exploring the integration, use only an isolated test environment with fictional data and a public client key. Never put service keys or secrets in `VITE_*` variables. Authentication, database access policies and scoring integrity require review before deployment with real users.

### Build and preview

```bash
npm test
npm run build
npm run preview
```

Node.js tests cover mode separation, the demo marker, legacy-key cleanup and session object requirements. They do not replace integration testing against a Supabase test environment.

Local preview is intended to check the build; it does not represent a validated public deployment.

## Repository structure

```text
src/
├── components/   # Reusable components
├── context/      # Authentication and gamification state
├── data/         # Mission catalog and simulated alerts
├── lib/          # Supabase client
├── pages/        # Prototype screens and flows
├── services/     # Weather integration
└── theme/        # Monthly colors and campaigns
supabase/         # SQL schema and seed data
fotos/            # Project records
```

- [Hackathon context and requirements (Portuguese)](CONTEXT.md)
- [Prompts used during development (Portuguese)](PROMPTS_ANTIGRAVITY.md)
- [Project records](fotos/)

These materials preserve the original concept; they do not imply that all requirements were implemented.

## Technical roadmap

- Validate authentication in a Supabase test environment (including email confirmation and OAuth), following separation of demo entry and real sessions.
- Visually distinguish API forecasts from simulated scenarios.
- Review Supabase access policies, scoring integrity and persistence.
- Replace fixed calendar references with date- and user-based progress.
- Add automated tests and validate a safe public demonstration.

## Team and contributions

Developed collaboratively during the hackathon:

| Team member | Main contribution |
|---|---|
| [Christian Rodrigues dos Santos](https://github.com/christiancode26) | Lead developer of the prototype. |
| Victor Otavio Marques Garcia do Nascimento | Led the project's ideation and definition of its proposals. |

## Copyright

Developed for an academic hackathon. All rights reserved by the authors.
