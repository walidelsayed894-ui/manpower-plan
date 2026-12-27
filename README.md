# ManPower Plan

Departmental manpower planning with routed approvals:

**Preparer → Head of Department / Dean / Vice Chancellor / Chancellor → HR**

- A Head of Department prepares a plan for their department. Each requested position records the
  position needed, number requested, current manpower, workload of the current manpower, expected
  workload of the requested position, and the justification.
- On submitting, the Head of Department picks the next level (Head of Department, Dean, Vice Chancellor or Chancellor)
  and enters that person's email. They are emailed a one-time sign-in link that opens the plan.
- Each approver can approve and forward to a higher level or to HR (again by level and email),
  return the plan for revision, or reject it. A comment is required to return or reject. HR gives
  the final approval.
- Only the person whose sign-in email matches the named approver can act on a plan.
- Logins are shared with the other AKUHS apps. People join ManPower as Heads of Department the first
  time they open it. Administrators create departments and
  assign Heads of Department to them under **Administration**.

## Stack

- Next.js (App Router, server actions) deployed on Vercel
- Supabase: Postgres, Auth, row level security. The database is the "manpower"
  schema of the shared AKUHS Recruitment project (`supabase/shared-project`); the connection details
  are in `src/lib/supabase/config.ts`. `supabase/migrations` is the history of the former
  stand-alone project: do not run those files on the shared project.

## Run locally

```bash
npm install
npm run dev
```

## Supabase auth settings

In Supabase → Authentication → URL Configuration, add `<app url>/**` to
**Redirect URLs** (the Site URL is shared with the other apps) so confirmation and approval links return to the app.

Approval emails are sent by Supabase Auth (the "Magic Link" and "Confirm signup" templates). The
built-in sender is limited to a few emails per hour; configure custom SMTP for real use.
