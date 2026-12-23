## Main Features

### 1. Progress dashboard access
- Users must be able to open the dashboard from a "Progress" link in the sidenav.
- Users can see the analytics of their own training.
- Coaches can see the analytics of their trainees, limited to the programs they coach.
- The dashboard is read only, no program or set can be edited from it.

### 2. Performed set data
- Analytics are calculated from performed values of sets marked as Completed or Attempted, Pending sets are ignored.
- Every set must store the date it was performed, set when it is marked as Completed or Attempted, so it can be placed in time.
- Performed data of the same exercise is combined across all programs the viewer is allowed to see.
- Performed data is assumed to be the planned data given the field is empty and the set is marked as Completed. Empty fields on Attempted sets stay empty.

### 3. Filters
- The user must select one exercise at a time, listing only exercises with performed sets.
- Results can be aggregated daily, weekly or monthly.
- The time window is defined with a From and To date, or with the quick ranges 4W, 12W, 6M, 1Y and All.
- From must be before To, otherwise an error message is shown on the field.
- Weight and distance units can be changed for display only, stored values are not modified.

### 4. Summary
- The header shows the total sessions, completed sets out of total performed and planned sets, and the date range.
- Summary cards show estimated 1RM, volume load, percentage of sets completed and average RPE.
- Estimated 1RM shows the change inside the time window.
- Volume load and sets completed show the change against the previous window of the same length.
- Average RPE shows the difference against the prescribed RPE.

### 5. Charts
- Estimated 1RM line chart, using the best set of each period, highlighting the best value in the window.
- Metric histogram per period with a selectable metric: volume load, top set weight, total reps, distance, time or power.
- The metric options depend on the columns the exercise has.
- Volume load is the sum of performed reps × weight.
- Hovering a bar shows the period, value, change against the previous period and number of sets.
- Periods without training stay empty, and a period still in progress is shown with the data to date.
- Set outcomes chart with Completed and Attempted sets per period.
- Effort chart comparing performed RPE against prescribed RPE per period.

### 6. Breakdown table
- A table lists each period with sessions, sets completed out of total, volume, change against the previous period, top set, estimated 1RM and average RPE.
- The most recent period is shown first.

### 7. Empty states
- When there are no performed sets in the time window, show a message with a "Show all time" button.
- Values that can't be calculated are shown as "—" instead of zero.

### 8. Mobile
- The dashboard must be usable on mobile, with filters and charts stacked in a single column.
- The breakdown table only shows period, volume, change against the previous period and estimated 1RM.

### 9. Trainee list
- Coaches must be able to open the list from a "Trainees" link in the sidenav, the link is only shown to coaches.
- The list shows the trainees of the programs the user coaches, with their handle, email, program, last session (date and time) and status.
- The list is sorted by last session, most recent first.
- The header shows the total trainees and how many trained this week.
- The list can be filtered by All, This week or Inactive, with the number of trainees on each filter.
- The user can search trainees by handle or email.
- A trainee trained this week if they performed at least one set in the last 7 days.
- A trainee is Inactive if they have not performed any set in the last 14 days.
- Active trainees show the percentage of sets marked as Completed out of the sets marked as Completed or Attempted in the last 4 weeks.
- When the coach has no trainees, show a message explaining how to start coaching, with a "Go to programs" button.

### 10. Trainee dashboard for coaches
- Selecting a trainee in the list opens their progress dashboard, with the same filters, charts and table.
- The header shows the trainee handle and an "All trainees" button to go back to the list.
- The "Trainees" link stays highlighted in the sidenav.

### 11. Trainee list on mobile
- Each trainee is shown as a card with the same info as the desktop list.
- The sidenav is opened from a menu button in the top bar.

### 12. App wide navigation
- The sidenav must be implemented on every authenticated route, including the existing program list and program screens (editing, trainee view and view and copy).
- The sidenav replaces the current top bar and its Log out button.
- On mobile every authenticated route shows the top bar with the menu button that opens the sidenav as a drawer.
- The login and signup screens don't show the sidenav.
- The link of the current section is highlighted.
- On desktop the sidenav stays visible while scrolling, with the session bar at the bottom.
- No existing function of the program screens may be removed or weakened by the new navigation, and the deleted trainee notice stays visible at the top.

### 13. UI design
- The design file `pwr-bldr-ux.figcraft` defines how the new screens look, using the constitution's Design System.
- Navigation is a sidenav with the app name, the links, and a session bar at the bottom with profile picture, handle, email and a Log out button with its icon in the danger colour.
- On mobile the sidenav opens as a drawer from the top bar.
- The workspace switcher drawn in the frames is not built for now, the links move up to take its place. This is an accepted difference in the visual check.
- Desktop frames are 1440 px wide and mobile frames are 390 px wide.
- The new screens must match these frames:

| Screen | Frames | Page |
|---|---|---|
| Progress dashboard | Trainee Dashboard, Trainee Dashboard · Mobile, Trainee Dashboard · States | Trainee Dashboard |
| Trainee list | Trainee list, Trainee list · Mobile, Trainee list · Empty | Trainees |
| Coach's view of a trainee | Trainee dashboard · Coach view, Trainee dashboard · Coach view · Mobile | Trainees |
| Sidenav and drawer | Sidenav — states, Nav drawer · Mobile | Programs |

### 14. UI testing with Playwright
- Follow the same procedure as the 006 spec (`specs/006-restyle-design-system`), with the visual check in `apps/web/tests/visual`, run with Playwright inside Docker Compose with its own database.
- The visual check must be written first and fail before the screens are built.
- Targets are generated from the design file, and the seeded data must be the same as drawn in the frames, with the current date fixed to Dec 20, 2026.
- Every frame is captured at its width and compared: position, size, padding, gap, radius and border within 1 px, colour and type style exactly, plus element order and visible wording.
- The same audit applies: no sideways scroll, clipping or overlap from 390 to 1920 px, and every control reachable with the keyboard with a name and visible focus.
- Surfaces without a frame are screenshotted at both widths and reviewed by eye.
- Differences must be fixed, or recorded as accepted exceptions with their reason after the design owner approves them.
- The design owner reviews the frame and app screenshots side by side and accepts every new screen.
- These checks only run on the new screens listed in section 13, existing screens are not checked in this feature.

### MUST not build this iteration (Non-Goals)
- No comparing multiple exercises or multiple trainees at once.
- No exporting or sharing of analytics.
- No goals, alerts or training recommendations.
- No readiness, fatigue, workload ratio or wearable based metrics.
- No bodyweight relative metrics.
- No inviting, adding or removing trainees from the trainee list.
- No workspaces: no workspace switcher, creating workspaces or filtering data by workspace. Coaches are identified by the programs they coach.
