# Napkin: khargny dashboard

## Build and run
- 2026-12-04: Turbopack `next build` panics "Symlink node_modules points out of the filesystem root" when node_modules is a junction to another worktree. Do instead: `npx next build --webpack` for checks, or add an uncommitted `turbopack: { root: '<worktrees dir>' }` for a Turbopack build and remove it after.
- 2026-12-05: `next build --webpack` can fail once in `next/font/google` (Cairo: "Cannot read properties of null (reading '1')"), a flaky font fetch, not the code. Do instead: rerun the build once before debugging.
- 2026-12-04: `next start -H 127.0.0.1` makes the proxy's /ar rewrite go to `localhost`, which Next treats as an external proxy, so `x-dash-lang` is lost and /ar renders English. Do instead: start without `-H` (or `HOSTNAME`), then check `<html lang="ar" dir="rtl">` with curl.

## Tests
- 2026-12-04: Vitest has no `@/` alias, so importing `admin-client` fails on `@/lib/config`. Do instead: `vi.mock('./admin-client')` and read error codes by shape (`.code`), not `instanceof`.

## Lint
- 2026-12-04: `react-hooks/set-state-in-effect` rejects resetting state in an effect when a sheet opens. Do instead: use the render-time previous-value pattern (`if (shown !== open) { setShown(open); ... }`) or store results keyed by the query.

## Shots
- 2026-12-04: `NEXT_PUBLIC_API_URL` / `NEXT_PUBLIC_BACKEND_BASE_URL` are baked in at `next build`; setting them only on `next start` leaves the app with no API. Do instead: set both before the build used for shots.
- 2026-12-04: `/dashboard/inbox?queue=…` forwards with a streamed redirect (200, then client-side), so WebKit logs the Inbox shell's cancelled `_rsc` prefetches as page errors. Do instead: open `/dashboard/applications?kind=…` directly for proof shots; check the forward in its own step with its errors kept apart.
- 2026-12-04: no playwright-core in this worktree or the junctioned node_modules. Do instead: use `worktrees/perf-probe/node_modules/playwright-core` (1.65.1, matches the installed webkit-2388).
- 2026-12-05: mocked-API shots need no real login: a local node server answering `/v1/auth/me` (role from the bearer) plus `session_token`/`token` cookies; build with both NEXT_PUBLIC URLs pointing at it (example: `worktrees/w69-shots/mock.cjs`). Do instead: copy that rather than starting the stack.
- 2026-12-05: a list row's meta line truncates at iPhone width, so whatever sits last disappears. Do instead: put the must-see value (counts) first in the meta line.
- 2026-12-04: kit search inputs have role `searchbox`, not `textbox`. Do instead: `getByRole('searchbox', { name })`.
