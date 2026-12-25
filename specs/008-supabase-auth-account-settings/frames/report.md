# Visual check report

Generated 2026-12-24T22:41:07.615Z against http://pwr-web:5173. Geometry within 1 px; colour and type exact.
Targets: `apps/web/tests/visual/targets.008.json`. Accepted differences: `apps/web/tests/visual/accepted.008.json`.

| Section | Differences | Accepted | Proposed | Status |
|---|---|---|---|---|
| profile | 0 | 3 | 0 | ✓ |
| profile-mobile | 0 | 3 | 0 | ✓ |
| security | 3 | 2 | 0 | ✗ |
| security-mobile | 5 | 2 | 0 | ✗ |
| reset-email | 0 | 6 | 0 | ✓ |
| reset-email-mobile | 0 | 4 | 0 | ✓ |
| reset-sms | 0 | 4 | 0 | ✓ |
| reset-sms-mobile | 0 | 2 | 0 | ✓ |
| reset-expired | 0 | 0 | 0 | ✓ |
| loading-session | 1 | 0 | 0 | ✗ |
| loading-session-mobile | 1 | 0 | 0 | ✗ |
| loading-program-list | 1 | 0 | 0 | ✗ |
| loading-program-list-mobile | 1 | 0 | 0 | ✗ |
| loading-program | 1 | 0 | 0 | ✗ |
| loading-program-mobile | 1 | 0 | 0 | ✗ |
| loading-trainee-list | 1 | 0 | 0 | ✗ |
| loading-trainee-list-mobile | 1 | 0 | 0 | ✗ |
| loading-profile | 0 | 2 | 0 | ✓ |
| loading-profile-mobile | 0 | 0 | 0 | ✓ |
| loading-security | 5 | 2 | 0 | ✗ |
| loading-security-mobile | 8 | 0 | 0 | ✗ |
| loading-dialog-choose | 1 | 0 | 0 | ✗ |
| loading-dialog-details | 1 | 0 | 0 | ✗ |
| reset-success | 0 | 1 | 0 | ✓ |
| passkey | 0 | 0 | 0 | ✓ |
| undrawn/check-email.390 | 1 | 0 | 0 | ✗ |

## profile

Screenshot: `profile.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| sidenav | height | 1021 | 900 | #10 |
| session-bar | y | 896 | 775 | #11 |
| card-profile › "Your public URL is pwr-bldr.app/@coach. Handles are unique and can be changed once every 30 days." | wording | Your public URL is pwr-bldr.app/@coach. Handles are unique and can be changed once every 30 days. | Your public URL is pwr-web:5173/@coach. Handles are unique and can be changed once every 30 days. | #12 |

## profile-mobile

Screenshot: `profile-mobile.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| account-tabs › "Profile" | x | 41.83–82.83 | 71.5–111.5 | #1 |
| account-tabs › "Security" | x | 153–205 | 241–292 | #1 |
| card-profile › "Your public URL is pwr-bldr.app/@coach. Handles are unique and can be changed once every 30 days." | wording | Your public URL is pwr-bldr.app/@coach. Handles are unique and can be changed once every 30 days. | Your public URL is pwr-web:5173/@coach. Handles are unique and can be changed once every 30 days. | #12 |

## security

Screenshot: `security.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| sidenav | height | 1293 | 900 | #10 |
| session-bar | y | 1168 | 775 | #11 |
| card-two-factor › "Not set up" | x | 233–292 | 231–290.40999999999997 |  |
| card-danger › "Permanently delete your profile, programs, logs and reviews. Trainees lose access to programs you shared." | wording | Permanently delete your profile, programs, logs and reviews. Trainees lose access to programs you shared. | Close your account and hide your profile and reviews. Trainees keep their programs, and your public programs stay on the Hub. |  |
| card-danger › "Delete account" | wording | Delete account | missing |  |

## security-mobile

Screenshot: `security-mobile.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| main | height | 1837 | 1793 |  |
| account-tabs › "Profile" | x | 41.83–82.83 | 71.5–111.5 | #1 |
| account-tabs › "Security" | x | 153–205 | 241–292 | #1 |
| card-two-factor › "Not set up" | x | 221–280 | 219–278.40999999999997 |  |
| card-danger | height | 227 | 183 |  |
| card-danger › "Permanently delete your profile, programs, logs and reviews. Trainees lose access to programs you shared." | wording | Permanently delete your profile, programs, logs and reviews. Trainees lose access to programs you shared. | Close your account and hide your profile and reviews. Trainees keep their programs, and your public programs stay on the Hub. |  |
| card-danger › "Delete account" | wording | Delete account | missing |  |

## reset-email

Screenshot: `reset-email.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| auth-card › "••••••••••••••" | wording | •••••••••••••• | •••••••••••••••• | #7 |
| auth-card › "••••••••••••••" | wording | •••••••••••••• | •••••••••••••••• | #7 |
| auth-card › "Sign out of all other devices" | wording | Sign out of all other devices | All your other devices will be signed out. | #6 |
| auth-card › "Sign out of all other devices" | x | 57–242 | 33–297 | #6 |
| footnote | x | 527.5 | 529.5 | #9 |
| footnote | width | 385 | 381 (1 text runs) | #8 |

## reset-email-mobile

Screenshot: `reset-email-mobile.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| auth-card › "••••••••••••••" | wording | •••••••••••••• | •••••••••••••••• | #7 |
| auth-card › "••••••••••••••" | wording | •••••••••••••• | •••••••••••••••• | #7 |
| auth-card › "Sign out of all other devices" | wording | Sign out of all other devices | All your other devices will be signed out. | #6 |
| auth-card › "Sign out of all other devices" | x | 45–230 | 21–285 | #6 |

## reset-sms

Screenshot: `reset-sms.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| auth-card › "Sign out of all other devices" | wording | Sign out of all other devices | All your other devices will be signed out. | #6 |
| auth-card › "Sign out of all other devices" | x | 57–242 | 33–297 | #6 |
| footnote | x | 527.5 | 529.5 | #9 |
| footnote | width | 385 | 381 (1 text runs) | #8 |

## reset-sms-mobile

Screenshot: `reset-sms-mobile.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| auth-card › "Sign out of all other devices" | wording | Sign out of all other devices | All your other devices will be signed out. | #6 |
| auth-card › "Sign out of all other devices" | x | 45–230 | 21–285 | #6 |

## reset-expired

Screenshot: `reset-expired.app.png`

No differences.

## loading-session

**Could not reach the drawn state:** locator.waitFor: Timeout 8000ms exceeded.

## loading-session-mobile

**Could not reach the drawn state:** locator.waitFor: Timeout 8000ms exceeded.

## loading-program-list

**Could not reach the drawn state:** locator.waitFor: Timeout 8000ms exceeded.

## loading-program-list-mobile

**Could not reach the drawn state:** locator.waitFor: Timeout 8000ms exceeded.

## loading-program

**Could not reach the drawn state:** locator.waitFor: Timeout 8000ms exceeded.

## loading-program-mobile

**Could not reach the drawn state:** locator.waitFor: Timeout 8000ms exceeded.

## loading-trainee-list

**Could not reach the drawn state:** locator.waitFor: Timeout 8000ms exceeded.

## loading-trainee-list-mobile

**Could not reach the drawn state:** locator.waitFor: Timeout 8000ms exceeded.

## loading-profile

Screenshot: `loading-profile.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| sidenav | height | 965 | 900 | #10 |
| session-bar | y | 840 | 775 | #11 |

## loading-profile-mobile

Screenshot: `loading-profile-mobile.app.png`

No differences.

## loading-security

Screenshot: `loading-security.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| sidenav | height | 1293 | 900 | #10 |
| session-bar | y | 1168 | 775 | #11 |
| main | height | 1293 | 1088 |  |
| main | icon | {"size":16,"color":"#e0505e"} | none |  |
| skeleton-1 | height | 250 | 248 |  |
| skeleton-2 | y | 650 | 648 |  |
| card-danger | present | yes | missing |  |

## loading-security-mobile

Screenshot: `loading-security-mobile.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| main | height | 1837 | 1128 |  |
| main | icon | {"size":16,"color":"#e0505e"} | none |  |
| skeleton-0 | height | 360 | 236 |  |
| skeleton-1 | y | 616 | 492 |  |
| skeleton-1 | height | 358 | 248 |  |
| skeleton-2 | y | 994 | 760 |  |
| skeleton-2 | height | 604 | 376 |  |
| card-danger | present | yes | missing |  |

## loading-dialog-choose

**Could not reach the drawn state:** locator.click: Timeout 8000ms exceeded.

## loading-dialog-details

**Could not reach the drawn state:** locator.click: Timeout 8000ms exceeded.

## reset-success

Screenshot: `reset-success.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| auth-card › "You're signed in. We signed you out of 3 other devices and emailed a confirmation to coach@example.com." | wording | You're signed in. We signed you out of 3 other devices and emailed a confirmation to coach@example.com. | You're signed in. We signed you out of your other devices and emailed a confirmation to coach@example.com. | #5 |

## passkey

No differences.

## undrawn/check-email.390

**Could not reach the drawn state:** locator.waitFor: Timeout 8000ms exceeded.
