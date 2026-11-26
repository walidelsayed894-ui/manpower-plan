# ManPower Plan

Departmental manpower planning with a fixed approval chain:

**Head of Department → Dean → Vice Chancellor → Chancellor → HR**

- A Head of Department prepares a plan for their department. Each requested position records the
  position needed, number requested, current manpower, workload of the current manpower, expected
  workload of the requested position, and the justification.
- Each authority can approve (forwarding to the next step), return for revision, or reject.
  A comment is required to return or reject. A returned plan restarts at the Dean when resubmitted.
- The first account to sign up becomes the administrator. Administrators create departments and
  assign each user's role and department under **Administration**.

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
`<app url>/auth/callback` to **Redirect URLs** so email confirmation links return to the app.
