# UI Contract: Feature 008

Appearance comes from the frames and the constitution's Design System. This contract fixes routes,
states, wording and the visual check.

## Routes

| Path | Screen | Who |
|---|---|---|
| `/login`, `/signup` | existing, plus "Forgot password?" and "Continue with Google" | signed out |
| `/check-email` | "Check your email", with resend and countdown | signed out |
| `/confirm-email?token=` | confirms, then `/programs`; else "This link has expired" with resend | anyone |
| `/second-step` | second step at login | half session |
| `/forgot-password` | email or phone | signed out |
| `/reset-password?token=` | Password reset · From email link | anyone |
| `/reset-password/code` | Password reset · From SMS code | anyone (it signs in while open) |
| `/reset-password/done` | Password reset · Success | after a reset |
| `/two-factor-removal?token=`, `/two-factor-removal/cancel?token=` | result of the email links | anyone |
| `/account/profile`, `/account/security` | account settings; `/account` goes to Profile | signed in |
| `/auth/popup` | closes itself and tells the page that opened it | Google popup |

Links with tokens remove the token from the address bar after reading it.

## Shell

- The session bar's profile row becomes a link to `/account/profile`, named "Account settings,
  @handle". Log out stays a separate button.
- `AccountShell`: 216 px rail with brand, "Back to app", heading "ACCOUNT", Profile, Security and the
  session bar. Mobile: top bar with section "Account", tabs Profile and Security, same drawer.
- Login, signup, recovery and second step use the centred card of the password reset frames.

## Skeletons

`components/ui/skeleton.tsx`: `Skeleton` (the block taken from `ProgressDashboard`, with
`motion-reduce:animate-none`) and `SkeletonRegion` (`aria-busy`, with a visually hidden "Loading").
Each screen keeps its own arrangement next to it. Blocks take their size from the frame.

| Place | Replaces |
|---|---|
| `RequireAuth` | session check, inside `AppShell` or `AccountShell` by path |
| `PublicOnly` | empty background, no shell |
| `ProgramList`, `ProgramDetail`, `TraineeList` | "Loading…" |
| `ExercisePicker`, `ExerciseDetailDialog` | "Loading…" or nothing |
| Profile, Security | new; the danger zone needs no data and is drawn at once |

## Wording

| Where | Text |
|---|---|
| Any recovery request | "If an account matches, we sent instructions. Check your messages." |
| Code by text, email was typed | "Enter the 6-digit code we texted to the phone number on the account, then choose a new password." |
| Reset, in place of the checkbox | "All your other devices will be signed out." |
| Set up first two-factor method | "Your other devices will be signed out." |
| Success | "You're signed in. We signed you out of your other devices and emailed a confirmation to {email}." |
| Google email has an account | "This email already has an account. Log in with your password, then link Google in Security." |
| Not configured | "Google sign-in is not available on this server." / "Text messages are not available on this server." |
| User not moved | "Your account needs attention before you can log in. Contact the person who runs this server." |
| Last method | "You need at least one way to sign in." |
| Handle locked | "You can change your handle again on {date}." |
| Second step, no way in | "Lost all your methods?" → "Remove two-factor by email. It takes 7 days." |
| Danger zone | the text in FR-073 |

## Behaviour

- Disabled Google and text buttons use `aria-disabled` with the explanation visible beside them, so the
  reason is reachable by keyboard and touch.
- The code field is one input drawn as 6 boxes, with `autocomplete="one-time-code"` and paste.
- Password strength bar as drawn: one segment per length step (8, 12, 16, 20) and a word. It informs
  only; the listed requirements decide.
- Recovery codes dialog after creation: Copy, Download, and "I saved them" to close.
- `ReauthDialog` runs password, second step or Google popup inside the dialog; the page stays mounted.
- "Save changes" and "Cancel" are active only with changes. Leaving with changes uses
  `UnsavedChangesGuard`.

## Visual check (feature 008)

`pnpm visual:008`, same rules as 007. Clock fixed to 2026-12-20, UTC. Frames: the table in the spec's
Design Reference. Loading frames hold the response back.

### Accepted differences

Summary only. The complete list, with the ids used in tasks.md, is
`apps/web/tests/visual/accepted.008.json`.

| Where | Difference | Reason | Status |
|---|---|---|---|
| Every account frame | No Billing link or tab | Spec | Accepted |
| Loading frames | No workspace switcher or Hub link; links move up | Spec | Accepted |
| Both reset frames | Text line in place of the checkbox | FR-066 | Accepted |
| Danger zone | New description | FR-073 | Accepted |
| Success | No number of devices | Supabase does not report it | Accepted |
| Loading frames | The content column fills the window, not only as far as the blocks | As on every screen; nothing shows | Accepted |
| Reset by email | 16 bullets beside "Strong", not 14 | "Strong" starts at 16 characters | Accepted |
| Account frames, desktop | The rail is one window high, the session bar at its foot | The rail stays in view (constitution, Layout) | Accepted |
| Profile, handle hint | The server's own address, not `pwr-bldr.app` | The shown address must be true | Accepted |
| Profile, buttons | "Cancel", "Save changes" and, with no picture, "Remove" are dimmed until they can be used | Behaviour above | Accepted |

**Reviewed by eye**: the undrawn surfaces listed in the spec, at 1440 and 390 px.
