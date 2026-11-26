-- Head of Department becomes an approval level (separate migration: a new enum value
-- cannot be used in the transaction that adds it).
alter type public.plan_status add value if not exists 'pending_hod' before 'pending_dean';
