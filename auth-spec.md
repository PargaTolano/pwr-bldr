## Main Features

### 1. Loading skeletons
- Every screen and dialog that waits for data must show loading skeletons as designed, replacing the "Loading…" texts.
- The performance dashboard skeleton is already done (own progress and coach view), it must not be changed other than reusing its block as the shared skeleton component.
- One block stands in for one whole section, card or row, with no inner detail.
- All blocks pulse together, and stay still when the user has reduced motion on.
- Navigation, page titles, labels and buttons that don't need data are drawn from the start, only what comes from the server becomes a block.
- The session check shows the app layout with blocks in place of the user data. The login, signup and password reset screens don't show it.
- The loading region must be announced as busy, and the blocks hidden from screen readers.
- When loading fails, the skeleton is replaced by the existing error message.
- The new screens must match these frames of the "Loading states" page, each with its mobile version except the dialogs:

| Screen | Frame |
|---|---|
| Session check | Loading · Session check |
| Program list | Loading · Program list |
| Program detail | Loading · Program |
| Trainee list | Loading · Trainee list |
| Profile settings | Loading · Profile settings |
| Security | Loading · Security |
| Choose exercise dialog | Loading · Dialog · Choose exercise |
| Exercise details dialog | Loading · Dialog · Exercise details |

### 2. Account settings navigation
- Users must be able to open their account settings by selecting their profile in the session bar at the bottom of the sidenav.
- Account settings has its own sidenav with "Back to app", the links Profile and Security, and the same session bar with Log out.
- "Back to app" returns to the program list.
- The link of the current section is highlighted.
- On mobile, the sections are shown as tabs under the top bar, and the menu button opens the account sidenav as a drawer.
- The Billing link, tab and screens are not built, this is an accepted difference with the design.

### 3. Profile settings
- Every user has a profile with picture, handle, display name and bio.
- The picture must be PNG or JPG, at least 256 × 256 px and up to 5 MB. It can be uploaded, replaced or removed, and when there is none the initials are shown.
- Pictures are stored in the server's `/uploads` directory, like the exercise images.
- Handles are unique ignoring upper and lower case, and can be changed once every 30 days.
- Existing users get their current handle (the part of the email before the @). When two users would get the same handle, the oldest account keeps it and the others get a number at the end.
- The handle and picture replace the ones calculated from the email everywhere they are shown today: session bar, trainee list and trainee dashboard.
- The bio is optional, with a maximum of 160 characters and a visible counter.
- Users can turn on or off "Show coaching reviews", "Feature public Hub programs" and "Accept new trainees". This spec only stores them, what they change is defined in `hub-spec.md`.
- "Save changes" stores everything at once, "Cancel" goes back to the last saved values.
- "View public profile" opens the user's public profile, which is built in `hub-spec.md`.

### 4. Supabase authentication
- Supabase Auth replaces the current login system for registration, login, sessions, password recovery and two-factor authentication.
- Email and password must be enabled by default, and work without any external account or configuration.
- For development testing, Supabase Auth and an inbox to read the emails it sends must run inside the same Docker Compose. A hosted Supabase project can be used through configuration only.
- Google sign-in and text messages need external credentials. When they are not configured, their buttons are disabled with a short explanation, and the rest of the app keeps working.
- Supabase is only used for authentication. Programs, permissions, profiles and files stay in the current API, database and `/uploads`.
- The API must verify the Supabase session on every request, and reject deleted accounts.
- When a session ends while editing a program, the user must be able to log in again without losing the draft, as it works today.
- Emails of deleted accounts can't be registered again.

### 5. Migration of existing users
- All existing users must be moved to Supabase Auth, linked to their current account by email, ignoring upper and lower case.
- Every user keeps their programs, shares, coaching, exercises and history. Current user ids don't change.
- Users keep their current password, nobody has to reset it. Supabase accepts the argon2 hashes the app already stores.
- Migrated emails count as confirmed, so users can log in right away.
- Logically deleted users are also moved, but blocked from logging in, so their email stays reserved.
- Open sessions end with the migration, users have to log in once.
- The migration can be run again safely: it never duplicates a user nor overwrites a password changed after it.
- At the end it reports how many users were moved, already linked and failed, listing the failed ones. A failure in one user doesn't stop the others.
- The old password hashes are only removed after every user is confirmed as moved.

### 6. Security: sign-in methods
- The screen shows the methods the user can sign in with, their status, and which one is the primary (the one used to register).
- Email and password shows when the password was last changed, or no date when it is unknown. "Change password" requires the current password.
- Users can link or unlink their Google account. The last remaining sign-in method can't be removed.
- After linking it, the user can use a "Continue with Google" button in the login screen.
- A Google sign-in must never be joined automatically to an existing account that has the same email. The user is asked to log in with their password and link Google from Security.

### 7. Security: contact details
- Users can change their email. It only changes after entering the code sent to the new address, and it must not belong to any other account.
- Users can add or change a phone number, confirmed with a code sent by text. It is optional.
- The phone number is always shown masked, except for the last 4 digits.
- Contact details are private, they are never shown on the public profile.

### 8. Security: two-factor authentication
- Authenticator app, text message, passkeys and recovery codes are all part of this iteration.
- Two-factor is optional, and is asked after the password when at least one method is enabled.
- The methods are authenticator app (6-digit codes), text message, and security key or passkey. Each can be set up and removed on its own.
- When the first method is enabled, 10 single-use recovery codes are created. The user can see how many are left and create new ones, which cancels the previous ones.
- The screen recommends having at least two methods.
- Adding or removing a method, and viewing recovery codes, asks the user to confirm their identity again.

### 9. Password recovery
- The login screen has a "Forgot password?" link that asks for an email or phone number.
- The answer must be the same whether the account exists or not.
- By email, the user gets a link that opens "Set a new password". By text, the user enters a 6-digit code and the new password in the same screen.
- Links and codes work once and expire after 1 hour. An expired link shows the "This link has expired" screen, where a new one can be requested.
- A new code can be requested after a visible countdown.
- New passwords need at least 12 characters, a number or symbol, and must not be found in known data breaches. When the breach check can't be reached, the password is accepted.
- These requirements also apply to signup and change password. Existing passwords keep working until changed.
- The user can choose to sign out of all other devices, on by default.
- After updating the password the user stays signed in, gets a confirmation email, and sees the success screen with "Continue to pwr-bldr" and "Review security settings".

### 10. Delete account
- Users can delete their account from the danger zone, after a confirmation dialog that asks for their password, or their Google account if they have no password.
- The deletion is logical, no data is physically removed. The user is signed out everywhere and can't log in again.
- When a coach deletes their account, each trainee becomes the owner of their coached copy, in the same operation.
- When a trainee deletes their account, coaching ends and the copy becomes theirs. The coach can still see it, read only, with the existing deleted trainee notice.
- Public programs stay in the Hub.
- The drawn description ("Permanently delete your profile, programs, logs and reviews. Trainees lose access to programs you shared.") contradicts these rules. It must be replaced with: "Close your account and hide your profile and reviews. Trainees keep their programs, and your public programs stay on the Hub."

### 11. UI design
- The design file `pwr-bldr-ux.figcraft` defines how the new screens look, using the constitution's Design System.
- The new screens must match these frames:

| Screen | Frames | Page |
|---|---|---|
| Profile settings | Account · Profile settings, and Mobile | Account · Dashboard |
| Security | Account · Security, and Mobile | Account · Security |
| Password reset by email | Password reset · From email link, and Mobile | Account · Password reset |
| Password reset by text | Password reset · From SMS code, and Mobile | Account · Password reset |
| Password reset results | Password reset · Success, Password reset · Link expired | Account · Password reset |
| Loading skeletons | Listed in section 1 | Loading states |

- Not drawn, to be composed from the existing components and reviewed by eye: the two-factor step at login, the setup dialogs of each method, the change password, email and phone dialogs, the delete account dialog, the first "Forgot password?" screen, and the "Continue with Google" button.
- Follow the same visual check procedure as the 007 spec (`specs/007-trainee-progress-dashboard`).

### 12. Working in parallel with the hub spec
- This spec owns the user's profile data, the shared skeleton component, the account sidenav, account deletion and database migration `0007`. The hub uses `0008`.
- `hub-spec.md` owns the Hub link of the main sidenav, the public profile and its skeleton, program visibility, tags and ratings.
- This spec should be merged first, the public profile needs its data.

### 13. Constitution changes needed before planning
- Authentication: from "Email and password" to Supabase Auth, with email and password enabled by default, running inside Docker Compose for development testing (R-01 stays the same).
- R-14 had to be revisited when authentication was extended. The proposal is to keep it as is, and apply it to Google sign-in and email changes too.

### 14. Assumptions to confirm
- Supabase's support for passkeys and recovery codes is recent, and its documentation is not consistent between versions. It must be checked while planning. If the version used lacks one, stop and update this spec before building that part.
- A user who deletes their account can't recover it by themselves.

### MUST not build this iteration (Non-Goals)
- No billing: no plans, payment methods, invoices, nor its loading skeleton.
- No workspace switcher.
- No sign-in methods other than email and password, and Google.
- No moving programs, permissions or files to Supabase.
- No changes to the performance dashboard skeleton.
- No public profile page, only its settings.
