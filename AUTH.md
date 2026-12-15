# Sign in — email only

AISE360 uses **email-only sign in**. There is no password, no OTP and no
magic-link email to open. A member types the address an admin already added, and
they are in. Anything else is told to ask the admin.

```
browser                        edge function `email-login`              Supabase Auth
   │  POST { email }  ───────────────▶  look up profiles (service role)
   │                                    not registered? 403 not_invited
   │  ◀───────────── { token_hash }     generateLink(magiclink)
   │
   │  verifyOtp({ type: 'magiclink', token_hash })  ─────────────────────▶ session
```

## Why this shape

- Supabase has no "sign in with just an email" API, so the token is minted
  server-side by the edge function. A browser cannot call `auth.admin.*` itself.
- The service-role key stays inside the edge function; the browser only ever sees
  a single-use, short-lived token hash.
- The session that comes back is a normal Supabase session, so **RLS keeps
  working exactly as before** — the UI role check is not the security boundary.
- Signups are disabled at the project level (`disable_signup = true`) and the
  `profiles` self-insert policy is gone, so the edge function is the **only**
  door in. An outsider cannot create an account and slip past the gate.

## Deploying

The function is already deployed to project `pjzwllwhdbezgbjnldnj` (AISE360).
To ship changes:

```bash
SUPABASE_ACCESS_TOKEN=<your personal access token> \
npx supabase functions deploy email-login \
  --project-ref pjzwllwhdbezgbjnldnj \
  --no-verify-jwt   # it runs before the user has a session
```

`--no-verify-jwt` is required: this endpoint is called by anonymous browsers.

## Adding or removing a member

Only rows in `public.profiles` with `is_active = true` can sign in. The first
successful sign in also creates the matching `auth.users` row automatically
(admin API, so `disable_signup` does not block it).

Add someone:

```sql
insert into public.profiles (email, full_name, role, is_active)
values ('newperson@aise360.com', 'New Person', 'employee', true)
on conflict (email) do update set is_active = true;
```

Roles: `founder`, `admin`, `employee`. Employees are blocked from finance,
expenses, invoices, reconciliation, performance and credentials in both the UI
and RLS.

Revoke access (keeps history, stops sign in):

```sql
update public.profiles set is_active = false where email = 'person@aise360.com';
```

The app re-checks the profile on every load, so a switched-off member is signed
out on their next visit even if they still hold a session token.

## Security notes — read this

Email-only login intentionally trades security for zero friction: **anyone who
knows a member's email address can open that member's account.** That is the
explicit product decision here, but it matters more than usual because this app
also stores bank reconciliation and client credentials. Mitigations in place:

- Membership gate: unknown and deactivated emails are refused before a token is
  minted (verified: `403 not_invited`), and the app signs out any session whose
  profile is missing or inactive.
- Public signup is disabled and authenticated users can no longer insert their
  own `profiles` row, so the membership list cannot be self-extended.
- Per-IP throttle inside the function: 10 attempts per minute, 60-second window.
  Edge isolates are short lived, so treat this as a speed bump, not a hard limit.
- Every sign in writes to `public.login_events`, which feeds the admin alert
  email.
- The token is single use and can only be exchanged once.

If you later want real identity verification, the clean upgrade is Google
sign-in: enable the provider in Supabase, gate it on the same `profiles`
allowlist, and keep `disable_signup` on. The login page and `src/lib/auth.ts`
are the only files that need to change.

## Troubleshooting

| Symptom | Cause |
|---|---|
| "The login service is not reachable" | Function missing or renamed. Check `supabase functions list`. |
| "This email is not registered yet" | No `profiles` row (or `is_active = false`). Add it with the SQL above. |
| "Your access is switched off" | The profile exists but `is_active = false`. Re-enable it. |
| Stuck on "Checking access…" | Edge function cold start, or the project is paused. Retry once. |
| Everyone is signed out after deploy | Expected if you also rotate keys in Netlify — sessions live in browser storage. |
| Signup returns `signup_disabled` | Expected. Members are added by an admin, not by signing up. |

## Rolling back

`git revert` the login commit. The only backend pieces are the `email-login`
function (delete it with
`npx supabase functions delete email-login --project-ref pjzwllwhdbezgbjnldnj`)
and the auth trigger; the rest of the app is unchanged.
