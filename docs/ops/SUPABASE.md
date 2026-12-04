# Supabase: persistent match statistics

Owner decision 2026-12-04: keep match stats in Supabase so they survive deploys and show how many play.

## One-time setup (owner)
1. Create a free project at supabase.com (region: EU, e.g. Stockholm/Frankfurt).
2. SQL editor → run:

```sql
create table public.matches (
  id bigserial primary key,
  at timestamptz not null,
  content text not null,
  mode text not null check (mode in ('bot','pvp')),
  winner smallint,
  reason text not null,
  duration_s integer not null,
  summary jsonb not null
);
create index matches_at_idx on public.matches (at desc);
alter table public.matches enable row level security; -- no public policies: only the server key can read/write
-- New projects no longer grant table rights to service_role automatically:
grant select, insert on table public.matches to service_role;
grant usage, select on sequence public.matches_id_seq to service_role;
```

3. Project Settings → API: copy the **Project URL** and the **service_role** key.
4. Render → warline-server → Environment: add `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`, save (redeploys).

## Check
`https://warline-server.onrender.com/stats` shows `"backend": "supabase"` and `perDay` (bot/pvp matches per UTC day).
The service_role key stays on the server only — never in the client or the repo.

## Data
Anonymous summaries only (decks, winner, reason, duration, per-card deploys/damage/kills). No names, ids or room codes.
