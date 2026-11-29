# 1minpro

AI quote generator for French tradespeople (plasterers, painters, electricians...).
The tradesperson describes the job in plain words, the app drafts a compliant quote
from their own price list, they check it, then send it to the client as a PDF or a
shareable link.

**Live:** [1minpro.com](https://1minpro.com) · **Demo without an account:** [1minpro.com/demo](https://1minpro.com/demo)

> The product and its UI are in French (target market: France).
> Code comments and internal docs are mostly in French too.

## What it does

- **Chat to quote**: the tradesperson describes the work, Claude proposes line items
  priced from their own catalogue. A human always validates before anything is sent.
- **Server-side totals**: amounts and French VAT rules are computed in code, never by the model.
- **Quote lifecycle**: draft, sent, accepted, invoiced, with sequential numbering and automatic follow-up emails.
- **Public share link**: the client can view and accept the quote without an account
  (token, expiry and status checked server-side).
- **PDF export**, Stripe subscriptions, rate limiting and error monitoring.

## Stack

| Layer | Tech |
|---|---|
| Framework | Next.js 15 (App Router, Server Components), TypeScript strict |
| Data & auth | Supabase (Postgres, Row Level Security, magic link + Google OAuth) |
| AI | Anthropic Claude API (`@anthropic-ai/sdk`), prompt caching, streaming |
| UI | Tailwind CSS, shadcn/ui |
| Payments | Stripe |
| Email | Resend |
| Rate limiting | Upstash Redis |
| Monitoring | Sentry |
| Tests | Vitest |
| Hosting | Vercel |

## Engineering choices

- **The model drafts, the code decides.** Prices, totals and VAT never come from the LLM output.
- **An error is not a zero.** A failed database read is never shown as an empty list or a 0 total.
- **Every RLS policy must reference the caller** (`auth.uid()`); a test reads the migrations and fails otherwise.
- **Structural tests** read the source code to block known bad patterns (unsafe auth checks,
  technical jargon shown to users, totals derived from capped queries).
- Deploys go through pull requests and are verified after merge (`npm run verify:deploy`
  checks that production serves the exact commit of `master`).

## Run locally

```bash
npm install
cp .env.local.example .env.local   # fill in your own keys
npm run dev                        # http://localhost:3000
```

Database schema: `supabase/migrations/` (applied in order with `npx supabase db push`).

Useful checks:

```bash
npm run test        # Vitest
npm run lint
npx tsc --noEmit
npm run verify:rls  # RLS policy audit
```

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): architecture and invariants
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md): deployment and manual steps
- [`SPEC.md`](SPEC.md): MVP scope

## Author

Built by **Tom Bax**, AI automation developer based in Perth, WA.
[baxia.fr](https://baxia.fr) · tom@baxia.fr

Source code shown for portfolio purposes. All rights reserved.
