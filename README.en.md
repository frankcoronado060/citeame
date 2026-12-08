# Citéame

[Versión en español](README.md)

Online scheduling, reminders and an AI receptionist for independent doctors in Colombia.

> **Project status:** early-stage working prototype (version 0.1.0), maintained by one person. No clinics use it with real patients yet. The WhatsApp (Meta), production payments (Wompi) and email (Resend) integrations are written but not yet connected or tested against live accounts. See [Current status](#current-status).

## The problem

Independent doctors usually book appointments by hand over WhatsApp. That costs them in two ways:

- **No-shows:** every patient who doesn't show up is a consultation that isn't paid.
- **Time spent on messages:** the doctor or an assistant spends hours answering "do you have a slot on Thursday?".

Citéame gives the doctor an online calendar, lets patients book without creating an account, and adds an AI assistant that handles administrative questions only. It never gives medical advice.

## What it does today

These features are in the code and covered by automated tests. "Written" means the code exists but has not been tested against the real service.

| Area | Features | Status |
|---|---|---|
| Clinic | Sign-up, hours, appointment types, blocked days, multiple users with roles and permissions | Works locally and on Supabase |
| Calendar | Weekly view, appointment states (confirm, attended, no-show, cancel), overbooking, no double-booking (enforced by the database) | Works |
| Public page | `/<slug>`: 4-step booking without an account, data consent (Colombia's Law 1581), private patient link to confirm, reschedule or cancel | Works |
| Patients | List, search and create. Contact data only, no medical records | Works |
| Waitlist | When a slot frees up, the first people on the list are notified | Written: the WhatsApp notice depends on connecting Meta |
| AI receptionist ("Ceci") | Books, reschedules and cancels through validated tools. Detects emergencies before calling the model and answers with fixed messages. Per-clinic usage caps. Replies in Spanish, English or French | Tested in the built-in simulator. Not tested against live WhatsApp |
| Reminders | Daily job that reminds patients with appointments in the next 26 hours, by WhatsApp or email | Written: needs Meta templates or Resend |
| Calendar feed | Private iCalendar link for Google Calendar, iPhone or Outlook | Works |
| Payments | Wompi checkout with integrity signature, automatic account activation and verified webhook | Tested with sandbox keys. Not in production |
| Admin | `/admin` panel with per-clinic metrics (no patient names), access codes, two-factor authentication, backups | Works |
| Security | Lockout after failed logins, signed sessions, security headers, append-only audit log, tested isolation between clinics | Works |
| Languages | Interface in Spanish, English and French | Works |
| Public directory | `/buscar` | Off by default |

## Architecture

- **Framework:** Next.js 16 (App Router, Server Actions), React 19, TypeScript.
- **Database:** PostgreSQL with Drizzle ORM. Locally it runs on PGlite (Postgres inside Node, nothing to install). In production, Supabase or any Postgres.
- **AI:** Anthropic API (Claude) through the official SDK. Every action the AI takes goes through tools validated with Zod.
- **Integrations:** WhatsApp Cloud API, Wompi (Colombian payments), Resend (email), Web Push.
- **Reference deployment:** Vercel (`pdx1` region) and Supabase.

Details (in Spanish) in [`arquitectura/`](arquitectura/README.md). Deployment, Wompi, WhatsApp, reminders and backups (in Spanish): [`docs/operacion.md`](docs/operacion.md).

## Requirements

- Node.js 20 or newer (developed on Node 24).
- npm.
- Nothing else to run it locally: the database is created in `.data/`.

## Local setup

```bash
git clone https://github.com/frankcoronado060/citeame.git
cd citeame
npm install
cp .env.example .env.local   # fill in at least SESSION_SECRET
npm run dev -- -p 3100
```

Or open it with nothing to install in GitHub Codespaces: **Code → Codespaces → Create codespace**. The environment comes with Node 24 and the dependencies.

Open http://localhost:3100 and create a clinic at `/registro`. To create a local admin, set `ADMIN_SETUP_TOKEN` and open `/admin/configurar?token=<that value>`.

Without `ANTHROPIC_API_KEY`, the receptionist only sends its fixed messages (emergencies and data consent). Without Wompi keys, accounts are activated with access codes.

## Environment variables

All of them are listed in [`.env.example`](.env.example) with a short explanation each. None of its values are real.

## Tests

```bash
npm test          # Vitest: each file runs against its own in-memory PGlite database
npm run lint
npx next typegen && npx tsc --noEmit
```

Tests don't call external services: the Anthropic SDK and outgoing messages are mocked.

## Folder structure

```
src/
  app/            Next.js routes (panel, public page, admin, API)
  app/actions/    Server Actions
  lib/            Logic: availability, payments, permissions, reminders, session...
  lib/assistant/  AI receptionist engine (tools, emergency detection, fixed messages)
  db/             Drizzle schema and connection
  i18n/           Strings in es, en and fr
drizzle/          SQL migrations
tests/            Vitest tests
scripts/          Migrate, back up and restore
arquitectura/     Decisions, compliance and scalability notes
docs/             Product documentation
```

## Current status

- Version 0.1.0, early-stage prototype.
- One maintainer. Outside contributions are welcome (see [CONTRIBUTING.md](CONTRIBUTING.md)).
- No real users yet.
- Before handling real patient data: legal review (Colombian Law 1581 of 2012), connecting and testing WhatsApp with Meta, and production payments.

## Roadmap

See [ROADMAP.md](ROADMAP.md).

## Security

To report a vulnerability, follow [SECURITY.md](SECURITY.md). Please don't open a public issue.

## License

[MIT](LICENSE) © 2026 Frank Coronado. You can use, copy, modify and distribute the code, including commercially, as long as you keep the copyright notice and the license.

The license covers the code only. The Citéame name and logo are not included: if you publish your own version, please use a different name.
