# ManPower Plan

Annual manpower and resource planning with routed approvals:

**Preparer → Head of Department / Dean / Vice Chancellor / Chancellor → HR**

- Two organizations, AKH and AKUHS, each with departments and sub-departments. Colours and logo
  follow the organization.
- For each calendar year (2027 to 2066) a Head of Department plans staff posts (current manpower,
  workload, justification, yearly cost) and other resources (equipment, supplies, IT, training…).
  A plan can be copied from the year before or repeated every year until a chosen one.
- A head linked to a department also plans for its sub-departments; a head linked to a
  sub-department sees only that one. Row level security enforces this.
- **Reports** has totals by year, category and department, a submission tracker and a CSV file.
- On submitting, the Head of Department picks the next level (Head of Department, Dean, Vice Chancellor or Chancellor)
  and enters that person's email. They are emailed a one-time sign-in link that opens the plan.
- Each approver can approve and forward to a higher level or to HR (again by level and email),
  return the plan for revision, or reject it. A comment is required to return or reject. HR gives
  the final approval.
- Only the person whose sign-in email matches the named approver can act on a plan.
- The first account to sign up becomes the administrator. Administrators create departments
  and link Heads of Department to them under **Admin**.

## Stack

- Next.js (App Router, server actions) deployed on Vercel
- Supabase: Postgres, Auth, row level security. Schema and workflow functions are in
  `supabase/migrations`.

## Run locally

```bash
cp .env.example .env.local
npm install
npm run dev
```

## Supabase auth settings

In Supabase → Authentication → URL Configuration, set **Site URL** to the deployed app URL and add
`<app url>/**` to **Redirect URLs** so confirmation and approval links return to the app.

Approval emails are sent by Supabase Auth (the "Magic Link" and "Confirm signup" templates). The
built-in sender is limited to a few emails per hour; configure custom SMTP for real use.
