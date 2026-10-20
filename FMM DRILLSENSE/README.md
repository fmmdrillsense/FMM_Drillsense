# FMM DrillSense

FMM DrillSense is a drilling-focused engineering decision-support application. Its first product milestone is a replayable, evidence-backed workflow for drilling anomaly triage, human-reviewed recommendations, and verified outcomes.

## Local configuration

Copy `.env.example` to `.env.local` and set:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

The frontend uses the Supabase project configured in `supabase/config.toml`. Never commit local environment files or service-role keys.

## Commands

```bash
npm install
npm run dev
npm run build
npm run lint
npm test
```

## Backend

Source-controlled SQL migrations live in `drizzle/migrations`. Supabase Edge Functions live in `supabase/functions`. Operational data must remain tenant-scoped and must not be exposed to anonymous users.

## Engineering safety

Risk scores and alerts are investigation aids, not certified well-control limits or autonomous control. Qualified personnel must verify evidence and approve consequential actions.

## Product and business

- **Owner Console** (`/admin`, platform administrators only): revenue, customers, users, leads, audit trail.
- **Customer workspace**: Team (`/team`), Plan & Billing (`/billing`), Engineering Calculators (`/calculators`), alongside monitoring, risk, well control and analytics.
- **Self-serve sign-up** creates a private organization on a 14-day trial; plan limits and read-only mode are enforced in the database.
- Pricing, go-to-market and revenue model: `docs/BUSINESS_PLAN.md`. Legal and compliance: `docs/LEGAL_CHECKLIST.md`; in-app templates in `src/lib/legalContent.js`.
- Migrations `20261020080000_*` and `20261020081000_*` add multi-tenancy, leads, invites, entitlements and admin RPCs. Both are applied to the live project; rerun them only through the migration workflow.
