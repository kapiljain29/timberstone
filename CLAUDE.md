@AGENTS.md

## Terminology: "Site", not "Project"

When a lead is **Booked** it becomes a **Site** (execution: stages 4–12,
DSR, closure). Use Site / `site` / `siteId` / `sites` in routes (`/sites`,
`/m/sites`), components, variables and UI text — never "project" for this
entity. Exception: the lead's **"Project Type"** field (`project_type`,
`project_types`: new project / repainting) keeps its name.

## CRITICAL RULE: DRY — Don't Repeat Yourself

Every piece of UI and logic has **one** home. Before writing code, search
for an existing component or helper and reuse or extend it — never
copy-paste and tweak.

- **Where shared code lives** (check here first):
  - `components/ui.js` — buttons, inputs, selects, cards, tables, badges,
    modals, empty / loading / error states. Screens compose these; they
    don't restyle raw HTML elements in their own way.
  - `components/` — layout and larger shared pieces (`AppShell`,
    `MobileUI`, `PhoneShell`, `Stepper`, `StageForm`, `RoleLink`,
    `ConfirmDialog` — `useConfirm()` for confirmation alerts; `Modal` —
    the one dialog frame (Escape / backdrop close the top one, `wide` for
    forms), which `ConfirmDialog` uses too; `FileDropBox` — file picker
    with thumbnails and a Remove button per picked file, previews from
    `useFilePreviews()` in `lib/useFilePreviews.js`, shared with
    `MPhotoPicker`; `ImageGallery` — the one way to show uploaded photos:
    thumbnails that open the full-screen viewer over the page
    (`ImageViewer`, yet-another-react-lightbox, loaded on demand — prev /
    next, swipe, zoom, download, thumbnails; never a new tab), with a
    `caption` per gallery; `useImageViewer()` + `onOpen` browse several
    galleries as one set, e.g. a DSR's photos). A file that isn't an image
    (`isImageFile()` — by `mime_type`, else the name; e.g. a PDF checklist)
    shows as a file tile that opens in a new tab instead.
  - `lib/api.js` — the only place that talks to the backend (see below).
  - `lib/` — shared helpers: formatting (dates, ₹ amounts, phone numbers),
    role/access checks (`lib/roles.js`), workflow steps (`lib/stages.js`).
- **Same thing twice → extract it.** When the same markup, hook or logic
  appears on a second screen, move it to `components/` or `lib/` in that
  change and switch both screens to it. Typical candidates: list screens
  (search + filters + pagination + table), form fields with error messages
  (`ApiError.fieldErrors`), branch switcher, status badges, file upload,
  confirm dialogs, data-loading with loading/empty/error states.
- **One way to load data:** use a shared hook / helper around `lib/api.js`
  for loading, error and empty states — don't hand-write the same
  `useEffect` + `useState` loading pattern in every screen.
- **Dropdown lists** come from the API's `/master` endpoints through one
  shared helper/hook — never fetch the same list differently on two screens.
- **No repeated literals:** route paths, role ids, status values and
  colours used in more than one file go in `lib/` constants (or CSS
  variables in `app/globals.css`).
- Web panel (`app/(app)`) and Supervisor app (`app/(mobile)`) share logic
  (`lib/`); only their presentation differs.
- **Don't over-abstract.** Share what is genuinely the same; don't build
  one component with many flags to cover screens that only look alike.
- Changing a shared component/helper → check every place that uses it
  (`get_impact_radius` / `query_graph`) in the same change.

## CRITICAL RULE: Confirm before impactful actions

Any action that is destructive, hard to undo, or affects someone other
than the person clicking must ask for confirmation first, using the
shared `useConfirm()` from `components/ConfirmDialog.js` — never
`window.confirm()` and never a hand-built modal.

- **Confirm:** delete / remove; **every status toggle — both activate and
  deactivate** (users, masters, any record whose status changes what
  appears in dropdowns or who can sign in); actions that sign
  someone out or revoke access (role change, branch removal); approve /
  reject (payment terms, credit notes); status moves that can't be walked
  back (close a site, cancel a work order, mark a lead Dead / Lost);
  bulk actions; discarding a form with unsaved changes when leaving it
  would lose real work.
- **Don't confirm:** plain saves and creates, filters, navigation, opening / cancelling a form with nothing typed.
  Too many confirmations train people to click through them.
- **Write the dialog for the decision:** title names the action and the
  record (`Deactivate Karan Mathur?`); message says what will happen and
  whether it can be undone; the confirm button repeats the verb
  (`Deactivate`, `Activate`, `Delete`, `Save and sign out`) — not "OK" /
  "Yes". `tone: "danger"` (default) for destructive actions (deactivate,
  delete), `"primary"` otherwise (activate, save and sign out).
- **Confirm before the API call**, and only once the client already knows
  the action is needed (e.g. a role edit that will sign the member out).
  The API stays the source of truth — the dialog never replaces a
  server-side check.

## CRITICAL RULE: Form fields — required marker and messages

- **Mark every required field with `*`.** Put the `required` attribute on
  its `<input>` / `<select>` / `<textarea>` (direct child of `.wf-field`)
  — `app/globals.css` adds the red `*` to the label. For a group (e.g.
  `CheckboxGroup`) pass `required`. Mark only fields the API really
  requires, and update the marker when that depends on another field
  (e.g. Branches is not shown when "All branches" is ticked). Forms keep
  `noValidate`, so the API does the checking and its messages are shown.
- **Spacing comes from the CSS:** fields in a `.wf-grid` row are spaced by
  its gap, and rows, full-width fields, `Alert` banners, `Annotation`s and
  loose buttons stacked directly in a card get the same 16px between them
  (`app/globals.css`). Don't add inline `marginTop` / `marginBottom` to
  space them. Notes and banners go above the `.wf-actions-end` row, never
  under it.
- **Show API validation messages as-is** under the field
  (`<FieldError>{fieldErrors.<param>}</FieldError>`). They already name
  the field ("Branch code is required") — never prefix the label again
  and never show a bare fragment like "is required".

## List screens: Search & Filters

Every list screen's search and filters sit in one collapsible
`FilterPanel filters={filters}` (`components/ui.js`) above the table, never
squeezed into the table box's header. It starts closed, and opens by
itself only when the screen opens with a filter already set (e.g.
`?department=`). State comes from `useListFilters(FILTERS)`
(`lib/useListFilters.js`): any change goes back to page 1, `Reset` returns
every filter (branch tabs too) to its default, and the panel header shows
how many are active. Use `SearchField` for text, `StatusFilterField` +
`statusParam()` for Active / Inactive (every master's list API takes
`status`), and a labelled `<select>` in a `.wf-field` for the rest.

## Success and error messages

Toasts (`components/Toast.js`, mounted once in `app/layout.js`) are for
success, general errors and informative messages only — **never for form
validation**. Send every submit through `useSubmit().post(path, body)`:

- **Success:** the API's message as a green toast ("Branch created
  successfully").
- **Field errors** (an error with a `param`, e.g. "Category is
  required"): shown only under the field via `fieldErrors` — no toast,
  no banner. `useSubmit` scrolls to and focuses the first one. If no field
  on the screen shows it, it falls back to a toast so a failed save is
  never silent — so render a `FieldError` for every param the form sends.
- **General errors** (no `param`: not found, no permission, server /
  network failure): a red toast.
- Actions without form fields use `useSubmit({ fieldErrorsInToast: true })`
  so every error is a toast (`useStatusToggle` does).

Pass `{ notify: false }` only when the screen shows a fuller success note
of its own (Change Password).

## Form buttons

Every form ends with one `.wf-actions-end` row: the buttons sit together
on the right, secondary first (`Cancel`, `Reset to Default`), then the
primary submit (`wf-btn primary`, labelled with the action — `Add Team
Member`, `Save Changes`). Never spread Cancel and Submit to opposite
edges. Only step-by-step wizards use `.wf-actions-end split` (← Back on
the left, the step's actions grouped on the right).

The `.wf-actions-end` row always goes **inside a card**: the last element
of the form's last `<Box>`, never loose under the cards on the page
background. A form split into several cards (e.g. `ProductForm`,
`TeamMemberForm`) puts it at the bottom of its last card. When the last
card changes from screen to screen (the `StageForm` wizard), the row gets
its own `<Box>` — as a card's only content it has no divider above it.
Buttons use the standard `.wf-btn` size — never resize them per screen.
Sign-in pages (`/login`, `/forgot-password`, `/reset-password`,
`/m/login`) keep their full-width `AuthCard` submit instead.

## CRITICAL RULE: Permissions drive the panel

Every role signs in to the web panel through the API; what it sees comes
from `session.user.permissions` ("module.action" keys from the Roles &
Permissions master), never from role names.

- **Sections:** `PANEL_ACCESS` in `lib/roles.js` maps each route to the
  permission needed to open it (`/branches` → `branches.view`,
  `/team/new` → `team.add`; `null` = every member; `false` = Super Admin
  only, for screens not on permissions yet). Add a row when you add a
  screen — the menu and the page guard (`canAccess`) both read it, and the
  member's home page is the first section in `MEMBER_HOMES` they can open.
- **Buttons:** wrap Add / Edit / Activate-Deactivate (and any other action)
  in `const can = useCan()` → `{can("branches.add") && …}`; links into
  another module check that module (`can("team.view")`). Hide what the
  user can't do — the API still refuses it (403) if they try.
- **Fresh:** `AppShell` calls `refreshProfile()` (`POST
  /api/admin/account/me`) on load, so permission changes show without
  signing in again. Super Admin always has every permission.

## Branch access and branch tabs

Branch access is set **per member** on the Team form (not by the role):
"All branches" (every branch, incl. ones added later) or ticked branches.
Super Admins always have every branch. The signed-in user's access is in
the session — `useMyBranches()` (`lib/roles.js`) → `{ allBranches,
branches }`, refreshed on every page load.

- **Branch tabs** (`BranchFilter`) on a list screen show only the user's
  own branches: use `useBranchTabs()` (`lib/team.js`) — never the
  `/master` list of all branches. Spread `tabs.params(value)` into the
  list request: the "all" tab is every branch for all-branch members and
  "All My Branches" (`branch_ids`) for everyone else. Show the bar only
  when `tabs.show` (more than one branch).
- **Granting access** (Team form): only all-branch editors see the "All
  branches" checkbox, and others are offered only their own branches — the
  API refuses anything more (403).

## Payment amounts are never displayed

The client keeps money in its own accounts software; this system only
captures payments (amount, date, reference — still entered and used by the
API's rules) and Accounts confirms each one. **No screen shows a payment
amount**: Payments list and its cards (counts only), the Order & Payments
card (payments without Amount; the schedule shows each instalment's share
and status, "N of M instalments received"; Record Payment doesn't suggest a
balance; no plan totals), the Orders list (no Grand Total / Received / Due),
Token & Booking ("Received" / "Part received" / "Not received yet"), the
site overview's Token and the dashboard (orders "Waiting for a payment" as a
count; no ₹ in Orders Needing Action). The API still returns the figures —
it is display only. Quotation prices and order-part values are not payments
and stay.

## Phone numbers

Every phone / mobile field is a country code + national number, entered
with the shared `PhoneField` (`components/ui.js`) and helpers in
`lib/phone.js`. The country code list is the API's `country_codes` from
the form's `/master` (never typed into the screen); `""` in form state
means the list's `default` code, and the resolved code is sent with the
number (`country_code` + `mobile_number`, or `phone_country_code` +
`phone` on branches). The API builds `…_with_country_code` — never send
it. Lists show the number with `formatPhone(code, number)`.

## Calling the Timberstone API

- Every backend call goes through `lib/api.js` (`api.get/post/put/patch/delete`,
  `login`, `logout`, `getSession`, `setActiveBranch`, `onSessionChange`).
  Never call `fetch()` against the API directly — `lib/api.js` handles the
  `{ is_crypto, req }` / `{ response }` envelope, AES (when
  `NEXT_PUBLIC_API_CRYPTO=1`), the Bearer token and `x-branch-id`.
- Access tokens are refreshed automatically: on a 401, `lib/api.js` calls
  `POST /api/public/auth/refresh` once (shared across concurrent calls) and
  retries; if the refresh token is rejected the session is cleared and
  `AppShell` sends the user to `/login`.
- Calls resolve with the API's `result`; failures throw `ApiError`
  (`status`, `errors` = `[{ param, msg }]`, `fieldErrors` = `{ field: msg }`
  for form validation messages).
- Config lives in `.env.local` (template: `.env.example`). `NEXT_PUBLIC_*`
  values are inlined at build time and visible in the browser.

## Installable app (PWA) and push notifications

The whole site is **one** installable app, "Timberstone ERP" — every role,
not only Supervisors (`app/manifest.js`, icons in `public/icons/`).

- **Service worker:** `public/sw.js`, registered on every page by
  `components/PwaSetup.js` (in `app/layout.js`). It shows pushes and opens
  their `link` on tap. It caches **nothing** — no leads, payments or
  customer data left on a lost or shared device. Served no-cache
  (`next.config.mjs`).
- **Browser side of push lives only in `lib/push.js`** (`enablePush`,
  `syncPush`, `stopPushForDevice`, `PUSH_API`). Don't call
  `pushManager` / `Notification.requestPermission` anywhere else.
- **Sending:** the API pushes every `notify()` (timberstone-api
  `notification.service.js` → `push.service.js`). Screens never send
  pushes; add a notification on the API and it is pushed too.
- **Installing:** `components/InstallBar.js` (in `app/layout.js`) shows
  an install bar at the top of every page until the app is installed —
  "Install App" where the browser offers one-click install, otherwise
  "How to Install" with the steps for that phone / browser
  (`installGuide()` in `lib/install.js`). × hides it for that tab; the
  permanent **Install App** link (`InstallAppLink` — sidebar footer, under
  the Sign in button) installs or brings the bar back with its steps. Bar
  and link are not shown in the installed app or on the `/m` screens.
- **Permission is asked only from a click:** the `PushPrompt` banner in
  `AppShell` and in the Supervisor app's `PhoneShell` ("Turn On
  Notifications"; `useEnablePush()` is the one turn-on action). The app's
  Profile also has a permanent **Notifications** row (`components/MPushStatus.js`:
  On / Off + Turn On / Blocked / iPhone not installed / off in Site
  Settings). The API sends every push with high urgency (`push.service.js`)
  so a sleeping Android phone shows it at once. Not shown on iPhone outside the
  installed app (push needs it there — the install bar covers that). "Not
  now" hides it for two weeks on that browser.
- **Sign-out goes through `signOut()`** (`lib/roles.js`): it stops push to
  the device while the session still exists, then logs out. Never call
  `logout()` directly for a signed-in panel user.
- Push on/off and the VAPID keys: Site Settings → Push Notifications. Its
  **Send Test Notification** pushes to the signed-in user's own devices —
  the quickest way to check a browser or phone.

## CRITICAL RULE: No hardcoded data once a screen is on the API

The wireframe runs on mock data (`lib/data.js` seed/constants,
`lib/store.js` localStorage "database", demo users in `lib/roles.js`).
We move to the real API **screen by screen**. When a screen is wired to
the API:

- **Every business value comes from the API** — records (leads, sites,
  call logs, team, architects, DSRs, notifications…), counts and dashboard
  numbers, and master lists (lead statuses, product types, lead sources,
  budget bands, branches, departments, queue statuses, call outcomes,
  callback slots, payment terms). Nothing is typed into the file.
- **The signed-in user comes from the session** (`getSession()` /
  `onSessionChange` in `lib/api.js`): name, role, allowed branches, active
  branch. No demo names, emails or role ids in the screen.
- **Remove that screen's imports of `lib/data.js` and `lib/store.js`**
  (and of the components it uses, if they read mock data). A migrated
  screen must not fall back to mock data when the API fails or returns
  nothing — show an error or empty state instead.
- **Handle all states:** loading, empty, error (show `ApiError` messages;
  use `fieldErrors` under form fields), and no-access (403/404).
- **Endpoint missing?** Do not invent a response shape or hardcode a
  stand-in. Leave the screen on mock data, and note the endpoint it needs
  in the status table below.
- **Clean up:** when the last screen stops using a mock export in
  `lib/data.js` / `lib/store.js`, delete that export.
- **Update the status table** below in the same change.

Allowed to stay in code: UI copy and labels, icons, colours, route paths,
layout constants, and the workflow step definitions in `lib/stages.js`
(until the API serves them — then they move too).

### Screen migration status

`mock` = still on wireframe data · `partial` = partly on the API (see notes) · `api` = fully on the API.

| Screen | Route | Status | Endpoints needed / notes |
|---|---|---|---|
| Web panel login | `/login` | api | `POST /api/public/auth/login`. The sign-in pages' brand panel (`components/AuthCard.js` — also forgot / reset password) shows the logo uploaded in Site Settings → General, from the public `POST /api/public/branding` (`useBranding()` in `lib/team.js`); the "T" mark until one is uploaded. Super Admin → full panel; every other role → "Member" panel built from its permissions (`lib/roles.js` `PANEL_ACCESS`). A role with no panel permissions gets a "no access yet" notice. Supervisors (`SUPERVISOR_SLUG`) stay signed in and go to the Supervisor app, `/m` (`SUPERVISOR_HOME`) — the installed app opens on `/`, i.e. here, so they must be able to sign in from this page |
| Forgot password | `/forgot-password` | api | `POST /api/public/auth/forgot-password` |
| Reset password (emailed link) | `/reset-password?token=` | api | `POST /api/public/auth/verify-reset-token`, `POST /api/public/auth/reset-password` |
| Supervisor login | `/m/login` | api | `login()` (`POST /api/public/auth/login`, same account as the panel). `PhoneShell` guards every `/m` screen: install screen first (`useOnboarded`), then no session → `/m/login` (`useMyUser()` in `lib/roles.js`); refreshes the profile once per load. Tab-bar Alerts badge = unread notifications. The app bar's sign-out button (top right) signs out after a confirmation — `useAppSignOut()` in `PhoneShell` (`signOut()` → `/m/login`), shared with Profile's Sign out |
| Panel shell (user, role menu, bell) | `components/AppShell.js` | partial | Signed-in user + sign-out (revokes refresh token) from the API session; demo role switcher only without a session. Bell + sidebar badge = the user's notifications (`useBellNotifications()` in `lib/notifications.js` — `/notifications/list`, polled every minute and reloaded after `notificationsChanged()`; opening one marks it read); demo roles without a session keep the sample `NOTIFICATIONS`. Needs: branch switcher (branch list already comes in the login response, in `session.branches`) |
| Dashboard | `/dashboard` | api | `POST /api/admin/dashboard/summary` (`since` = start of today on the device; branch tabs via `x-branch-id` like leads). Open to every member — it is their home page after sign-in. The API returns one section per permission (null otherwise), already limited to the user's branches and data scope: `leads` (Leads → View: totals, new today, unassigned only with Leads → Assign, by status / by source, latest 5 — their Assigned To column only with Leads → View Activity), `call_queue` (Call Queue → View: a caller's own queue; for anyone else every queue in their scope, `everyone: true`), `designs` (Design Requests → View: by status, latest 5), `sites` (Sites → View — Operation Heads: total, to measure, deliveries to confirm, latest 5 with measurement + `OrderStatus`), `orders` (Orders & Payments → View — Accounts: ready for order, to dispatch, payments due, received today, Orders by Stage, Orders Needing Action → `/orders/[leadId]`). Counts link to the filtered lists (`/leads?status=` / `?source=` / `?assigned=unassigned`, `/design-requests?status=`). Latest notifications from `useBellNotifications()`. The `sites` section also has handover tiles (`handover_counts`: Handovers to approve, Handovers with the client — to send + waiting —, Sites handed over) and a **Handovers Needing Action** table (`handovers`: site → `/sites/[id]`, customer, handover date, final / quoted sq.ft, sent by, `stage_label` badge via `handoverStageTone()` in `lib/handover.js`), shown when there are any. Approvals and DSR tiles come back when those modules are on the API |
| Call queue | `/call-queue` | api | Opened with **Call Queue → View** (`call_queue.view`, its own row on Roles & Permissions; logging calls is still Leads → Call). `POST /api/admin/call-queue/list` (`view` due / upcoming / closed as tabs, search, `call_status`, `lead_status_id` (the lead's current status, options = the master's `lead_statuses`), `user_id`; branch tabs via the `x-branch-id` header like leads), `/summary` (header cards; `since` = start of today on the device), `/master` (`callers`, `call_statuses` `{ value, label, open }`, `lead_statuses` — `useCallQueueMaster()` in `lib/team.js`). A lead lands here when it is assigned to a caller (`/leads/assign`). Callers = members whose role has Leads → Call (`leads.call` — sales users, and sales team leads who work leads themselves; they open on their own queue and can still switch to their team's). The queue owner (`leads.call`) logs each call inline → `/call-queue/log-call` `{ id, call_status, next_callback_at, lead_status_id, remark }` (callback time for open outcomes, required for "Callback scheduled"; it becomes the required "Next Follow-up" when the lead moves to a `needs_follow_up` status, or stays in one and the outcome is closed; changing the lead status is confirmed). A row with a next call date (callback / follow-up) stays in the queue whatever the last outcome — Upcoming until then, Call Now from then. "Viewing Queue Of" lists the other `callers` (team / all data scope) — their queues are read-only — plus "Everyone" (`all_users: true` on `/list` and `/summary`: every queue in the user's data scope, rows show whose queue). Callers open on their own queue; anyone else (e.g. Super Admin) opens on Everyone. Leads in a `hide_from_call_queue` status (Dead, Lost — Lead Statuses master) never show in the queue, its counts or the dashboard's call tiles; the Lead Status filter leaves those statuses out. Click-to-dial / recording still need a telephony provider. A `needs_token` status (Booked) in the log-call form shows the same `TokenFields` (token, or reason to ask approval; `token_min_amount` from the call-queue master) |
| Leads list | `/leads` | api | `POST /api/admin/leads/list` (search, `status`, `lead_source_id`, `assigned_to`, `unassigned`, `project_type`, `work_type`, `budget`, `planning_to_start`, Created Date range → `from_date` / `to_date` — days in the Site Settings time zone, both inclusive; one `components/DateRangeField.js` picker (react-day-picker: two-month calendar, presets Today / Yesterday / Last 7 / Last 30 Days / This / Last Month, Clear; two clicks pick a range, applied on the second)), filter lists from `/leads/master` (`useLeadMaster()` in `lib/team.js`). Leads are scoped by the `x-branch-id` header, not a body field: branch tabs use `useBranchTabs().branchId(value)` (the branch, or `ALL_BRANCHES` = every branch the user has) passed as `useApiData(…, { branchId })`. Assigned To filter and column only with `leads.activity` (the column shows only the latest assignee — `assignees` come oldest first — and filtering by a person lists the leads whose latest assignee they are, i.e. the ones they handle now; the export does the same): Anyone / Unassigned (only with `leads.assign` — a branch lead manager's queue) / a person (`assignees`). With `leads.assign`: row checkboxes + "Assign N leads" (`components/LeadAssignForm.js`, `team_assignees`, confirmed first) → `POST /leads/assign` `{ lead_ids, assigned_to, remark }`. **Export to Excel** (Leads → View) → `POST /leads/export` with the same filters and branch, no page / limit: the API builds the .xlsx of every matching lead (not just the page on screen; max 20,000, else a toast to narrow the filters) and returns it base64 (`{ file_name, mime_type, content }`), saved with `saveBase64File()` (`lib/download.js`). `?branch=` / `?assigned=unassigned` / `?status=` / `?source=` preselect |
| New lead / Edit lead | `/leads/new`, `/leads/edit/[id]` | api | Form in `components/LeadForm.js` (shared; discard-changes confirm on Cancel). `POST /leads/create` (sent with the picked branch as `x-branch-id`; Assigned To = `assignees` from `/leads/master` for that branch, "Me" = the signed-in user; optional first status from `lead_statuses`) and `/leads/update` (Edit loads `/leads/details`; branch, status and assignees can't change there). Lead source + sub-source from `/leads/master` (`lead_sub_sources` of the sent `lead_source_id`), Requirement in Cladding = main categories (`useCategoryOptions()`), option lists (`project_types`, `work_types`, `planning_to_start`) from the master. Estimated Area and Budget are free-text boxes (max 150; the master's `estimated_areas` / `budgets` are only `<datalist>` suggestions — the API returns older leads' coded values, e.g. `5-10_lakhs`, as their label). The Leads list's Budget filter is a "contains" text search. Optional Architect = `architects` from `/leads/master` (active, of the lead's branch or shared; reset when the branch changes on Add; a since-deactivated architect stays selectable on Edit) → `architect_id`; lead detail shows it. The wireframe's Design Required, Site Reference and Notes fields are left out until leads store them |
| Lead detail | `/leads/[id]` | api | **Leads → View Activity** (`leads.activity`) shows — and loads — the lead's activity: Assigned To + assignment history, Status History, Call History and Token & Booking; without it (e.g. Marketing) the page shows only the lead's details (and the sections of other modules the role has). `POST /leads/details`, `/leads/status-history`, `/leads/assignment-history` (all with `x-branch-id: all`), Change Status (`leads.edit`, confirmed) → `/leads/update-status` `{ id, status, remark, next_follow_up_at }` — a status with `needs_follow_up` shows a required Next Follow-up date (`FutureDateTimeField`), and the lead's current follow-up status is offered again to reschedule; the header shows the lead's `next_follow_up_at` and status history the date set with each change, Assign (`leads.assign`) → `/leads/assign`; each assignee in Assigned To has **Remove** (`leads.assign`, confirmed — `components/LeadAssignees.js`, shared with the site page) → `/leads/remove-assignee` `{ id, user_id }` (the lead leaves their call queue, they are notified); the assignment history marks removals (`action` = `removed`, `LEAD_ASSIGNMENT_ACTION` in `lib/team.js`). Meta Lead Ad box (campaign, form, `user_answers`) for Meta leads. Design section (`components/LeadDesign.js`, `designs.view`) — the whole section appears only once the lead is Booked (`is_booked` on the lead = its status has `needs_token`; the API refuses earlier requests with 409), or when the lead already has design requests (history stays visible): "Design required?" → designer (`designers` from `/design-requests/master` for the lead's branch) + brief → `/design-requests/create` (`designs.add`, confirmed); the request's files and activity (`components/DesignRequestView.js`); Review Design → `/design-requests/review` approve / ask for changes (`designs.approve`, comment required for changes, confirmed). Call History → `/call-queue/history` (labels from `useCallQueueMaster()`). The wireframe's Step 2 (rough estimate, discussion notes), Step 3 (measurement, advance payment, sales operator) and Convert to Site are left out until the API has them (rough-estimate / measurement fields on leads, sites). **Token (Booked):** a `needs_token` status shows `components/TokenFields.js` in Change Status (required Tentative Area (sq.ft) + Tentative Quotation Amount (₹) → `tentative_area` / `tentative_quotation_amount`, saved on the lead — with an approval request, when approved — and shown in the lead's Requirement details; then token amount / date / reference — `token_min_amount` from `/leads/master` — or "Book without the full token" + reason: the API asks Management for approval and the status stays until approved). **Tentative Quotation** (`components/LeadQuotation.js` + form `components/QuotationForm.js`, helpers `lib/quotation.js`; Quotations → View / Add / Edit; any lead): `POST /api/admin/quotations/tentative` (the lead's quotation + every revision), `/revision` (one revision with items — to start an update), `/master` (`categories`, `areas`, `gst_rate`), `/products` (a line's Category → its products, searched as you type) and `/colors` (the picked product's colours, from Products → Colors, as colour-pattern suggestions — free text still allowed) via the shared `components/Autocomplete.js` (API search on typing, 20 at a time; list positioned against the window so table scroll doesn't clip it), `/create`, `/update` (+ required `remark`; saved as a new revision `…-R1`, `-R2`). Lines: product / area / colour pattern / quantity sq.ft / MRP ₹ per sq.ft (the column is "MRP / Sq.ft", the PDF "MRP per Sq. Ft.") / **discount %** (per line — Tentative and Final only, when the master's `discount.enabled`; `discountLimit()` in `lib/quotation.js` gives the type's limit from `discount.max_tentative_pct` / `max_final_pct`; on a Tentative Quotation the limit is the most allowed — the input stops there and a line above it shows "Max N% allowed" (`discountCapped()`), unless Site Settings turns on `discount.tentative_above_limit`; otherwise a line above it is marked "needs approval" and a required "Reason for the Higher Discount" → `discount_reason` appears; a Final Quotation notes Accounts approval when `discount.accounts_approval`; row errors `items.N.discount_pct`), plus freight and "Rounded Off" (the rounded amount the customer pays — printed, never added: Grand Total = Total + GST); the totals shown are a preview (`quotationTotals()`), the API calculates what's saved and generates each revision's PDF (`pdf_url`) in the company layout. The card shows the current version (with its discount) and the full history with each PDF; under it **Approval Before the Client** (`components/QuotationApprovals.js`, from the revision's `approval`: discount above limit / Accounts approval — state badges, the requests with who decided and their comment, Open request → `/approvals/<id>`, and `blocked_reason`). **Save as Draft / Save:** the form has both — Save as Draft (`as_draft: true`: no reason or approvals asked, PDF watermarked DRAFT; the card marks the version "(Draft)", its button becomes Edit Draft and changes it in place) and Save Quotation (final; Reason for the Change needed after the first version). **Send to Client** (`components/QuotationSendToClient.js`, Quotations → Edit, once `ready_for_client`): confirmed, → `/quotations/send-to-client` — for now records that the team shared the PDF themselves (WhatsApp later); the version's sends are listed, Send Again allowed; the history table has a Sent column. Approve / Not Approved (`QuotationClientDecision`) show only when `ready_for_client` and `sent_to_client`. Choosing a booking status pre-fills Tentative Area / Quotation Amount from `tentative_quotation` on the lead. **Move to Site** (`components/LeadSite.js`, Sites → Add): a Booked lead not yet moved shows a form — site name (defaults to company / lead name), address, expected start date, Operation Head (`operation_heads` from `/sites/master` = members with the Operation Head role in the lead's branch, `useSiteMaster()`), note → `/sites/create` (confirmed; the Operation Head is notified and can then open the lead); once moved, the card shows the site code (`<branch code>-S-0001`), name and Operation Head (`site` on the lead). Once moved to Site, the lead page also shows the site's **Measurement** (`SiteMeasurements`, Sites → View) and the **Final Quotation** step (`components/FinalQuotationStep.js`, shared with the site page: the card for Quotations → View, else a "Next step: Sales makes the Final Quotation…" note) — the same `LeadQuotation` / `QuotationForm` with `type="final"` (`QUOTATION_TYPES` in `lib/quotation.js`; `POST /api/admin/quotations/final`, `/create` with `quotation_type: final`, numbered `…/FQ/0001`, PDF titled "Final Quotation"): Create only once `site.latest_measurement` is set (the API refuses earlier with 409); a new one starts from the tentative quotation's current lines; an info note shows when a newer measurement was uploaded after the current version. **Client's answer** on both quotation cards (`components/QuotationClientDecision.js`, Quotations → Approve): Mark Approved (confirmed — locks the quotation: Update is hidden; Final → the order's payments start), Not Approved (client's reason, optional), Undo Approval (reason required, confirmed) → `/quotations/client-decision`; the answers' history; labels from the quotation master's `client_statuses`. Under the Final Quotation: the **Order & Payments** card (`components/OrderPayments.js`, reloaded when the quotation's answer changes). Token & Booking card (`components/LeadBooking.js`, `/leads/booking`): token received vs minimum, payments, the approval request's state, "Attach receipt" (`/leads/payment-receipt`, multipart, by whoever recorded the payment) |
| Design requests | `/design-requests`, `/design-requests/[id]` | api | `POST /api/admin/design-requests/list` (search, `design_status`; branch tabs via the `x-branch-id` header like leads), `/details`, `/master` (`designers`, `design_statuses`, `file_types` — `useDesignMaster()` in `lib/team.js`). The designer uploads the design JPEGs (one `FileDropBox`, at least one) on the request page, plus optional links to the working files — DWG, SketchUp, 3ds Max (`link_types` from the master: `{ value, label, field }`, sent as `dwg_url` / `sketchup_url` / `max_url`; those files aren't uploaded) → `/design-requests/upload` — **multipart** via `useSubmit().upload(path, formData)` / `api.upload` (not the JSON envelope); each upload's links show under its JPEGs (`links` in `/details`); only the request's designer (or Super Admin), while it is pending / changes requested. Before (or between) uploads the designer gives the expected completion date & time (+ optional note) on the request page → `/design-requests/set-eta` `{ id, expected_at (ISO), comment }` (same rules as upload; the requester is notified, every change is in the Activity); shown as "Expected Completion" in `DesignRequestView` and an "Expected By" column on the list, with an Overdue badge once it passes while still waiting (`designOverdue()` in `lib/team.js`). JPEG previews load from the API's `UPLOAD_BASE_URL`. Notifications link here (`?status=` preselects the status filter) |
| Approvals | `/approvals`, `/approvals/[id]` | api | `POST /api/admin/approvals/list` (Pending / Approved / Rejected / Cancelled / All tabs — `pending` count on the Pending tab; search, `type`; branch tabs via `x-branch-id`), `/details`, `/master` (`types`, `approval_statuses` — `useApprovalMaster()` in `lib/team.js`), `/decide` `{ id, decision: approve / reject, comment }` (Approvals → Approve; comment required to reject; both confirmed; shown only when `can_decide` — nobody decides their own request). Requests come from other modules (booking a lead without the full token; a quotation discount above the limit — `quotation_discount`; a Final Quotation's Accounts approval — `quotation_accounts`, decided by Quotations → Accounts Approval, which the `accounts` role has with Approvals → View); one-line description per type in `components/ApprovalSummary.js`; the request page shows the quotation version and its PDF (`quotation_revision`) so approvers without Leads → View can check it. Who may decide is per type (`can_decide`). Approvers are notified (bell + email). `approvals.view` opens the screen (non-approvers see only their own requests) |
| Sites list | `/sites` | api | `POST /api/admin/sites/list` (search by site code / name or customer, `operation_head_id` — Operation Heads from `/sites/master` for the branch tab; branch tabs via `x-branch-id` like leads). Sites → View opens it. Visibility = data scope: sites the user (or their team) heads or moved to Site, plus the site of every lead they can see; "all" roles see every site in their branches. Sites come only from Move to Site on a Booked lead. Measurement column = `latest_measurement` (`measurementLabel()` in `lib/format.js`: "v2 · 10 Nov 2026" / Pending). Order column = `order_status` (`components/OrderStatus.js`: order no. + stage badge, "—" until the Final Quotation is approved) |
| Site detail | `/sites/[id]` | api | `POST /api/admin/sites/details` (with `x-branch-id: all`): **Layout:** header (site, customer, branch, Operation Head, Open Lead →), then the site's progress in five clickable steps (`siteJourney()` in the page: Measurement → Final Quotation → Order → Dispatch → Delivery, from `latest_measurement` + `order_status`; done / current / upcoming, each with a state line) and a **Next step** banner with Open →; then the **50% work completed banner** (`components/SiteWorkProgress.js`, from `/details` `work_progress: { latest, can_decide }`, shown to everyone: pending for approval — amber, with the supervisor's note and photos —, approved — green — or rejected — red, with the reason; the site's Operation Head / Super Admin (`can_decide`) gets Approve (confirmed) and Reject (reason dialog, then confirmed) → `/sites/work-progress/decide`; approval tells the order team the progress payment is due), then the **Handover banner** (`components/SiteHandover.js`, from `/details` `handover: { latest, can_decide, can_client }`, titled with the handover's `stage_label`, a line per step — sent by the supervisor, Operation Head's answer, sent to the client (count), client's answer: while someone has to act — the supervisor's final measurements as a table (Product, Area Names, Quoted, Final, Difference, Remark, Total), the final measurement sheet and the signed letter (`ImageGallery`, PDFs as file tiles), received by / client's appreciation, and Handover Letter (PDF) ↗ (`letter_url`); approved — "Site handed over", green — or rejected, with the details folded under a summary; Approve / Reject for `can_decide` → `/sites/handover/decide`; then, for `can_client` (the Operation Head), **Send to Client** (confirmed — for now records that the team shared the letter themselves, WhatsApp later; Send Again) → `/sites/handover/send-to-client`, and once sent **Client Approved** (confirmed) / **Not Approved** (client's reason) → `/sites/handover/client-decision`; client approved = handed over, the order team is told the handover payment is due). Both banners decide through `useSiteDecision()` (`components/SiteDecision.js`: Approve confirmed; Reject → reason dialog, then confirmed), then tabs (`?tab=` in the URL, `TabBar`): Overview (Site, Supervisors, Sales Team — the lead's assignees from `/details` `sales`, only with Leads → View Activity, Remove via `LeadAssignees` with Leads → Assign —, Customer & Booking), Measurement (tag `vN`), Final Quotation, Order & Payments, Delivery, Contractors, DSR, Material Requests (tag = pending count; the page loads them with `useSiteMaterialRequests()` and passes them to `SiteMaterialRequests`). Tabs a user can't open show a permission note. site (code, address, expected start, Operation Head, note, moved by, Order = `order_status` via `OrderStatus` — shown with Sites → View alone) and Customer & Booking (lead contact, status, tentative area / quotation, `token_paid`); Open Lead → with Leads → View. **Measurement** card (`components/SiteMeasurements.js` → `POST /api/admin/sites/measurements`, Sites → View): the version in use (uploaded by / when, supervisor's note, measurement form and site photo thumbnails via `ImageGallery` in `components/ui.js`), a Version picker for earlier ones; empty until a supervisor uploads it from the app. **DSR** (`components/SiteDsrs.js` → `POST /api/admin/sites/dsr`, Sites → View, read-only): the Daily Site Reports the site's supervisors submitted from the app — a date-wise list on the left (latest first, each date with contractors · labour · N absent; stacked above on narrow screens) — clicking a date shows that day's report on the right: submitted by / when, totals (`StatCard`s: contractors, labour on site, longest to finish, photos) and a card per contractor (`components/DsrRows.js`, shared with the Supervisor app) — name, product · area, labour and days-left badges (Done at 0, amber ≤ 3), remark, photo thumbnails (`ImageGallery`; the day's photos browse as one set); a note until the first one. The Operation Head is notified of each DSR (link `?tab=dsr`). **Contractors** (`components/SiteContractors.js`, after Delivery Challans): `POST /api/admin/sites/contractors` → `{ can_edit, lines, contractors }` — per item of the approved Final Quotation (`lines`; an info note until the client approves it): Product, Contractor Name (free text), People, Tentative Finish, Remarks, total people; with Sites → Assign (`can_edit` — the Operation Head) + Add Contractor / Edit in a dialog (Product = a `lines` item, Contractor Name, No. of People Required, Tentative Finishing Date, Remarks; closing with changes confirmed) → `/contractors/create` / `/update`, Remove (confirmed, kept as status 0) → `/contractors/remove`; the site's supervisors are notified of a new contractor. **Extra Material Requests** (`components/SiteMaterialRequests.js`, after Delivery Challans; hidden until the site has one): `POST /api/admin/sites/material-requests` → `{ can_decide, requests }`; only the site's Operation Head (or a Super Admin, `can_decide`) sees Approve (confirmed — the extra becomes orderable, reloads Order & Payments) / Reject (reason required, confirmed) → `/material-requests/decide` `{ id, decision: approve / reject, comment }`. Approved extras show on the order's Quotation Lines as "+ N extra approved" (`extra_quantity`; Left includes it). Under it the next step, `components/FinalQuotationStep.js` (lead loaded with `/leads/details`, needs Leads → View; without it a "Next step: …" note). The rest of the stepper / Progress (stages 4–12) is hidden until the stages are on the API — `components/Stepper.js` and `lib/stages.js` stay for then |
| Material Requests | `/material-requests` | api | Sites → View (`sites.view`; menu under Site Execution, after Sites). Every site's extra material requests the user can see — `POST /api/admin/sites/material-requests/list` (tabs Pending / Approved / Rejected / All with `counts`; search by site / customer; branch tabs via `x-branch-id`; `?status=` preselects a tab). Header cards: Waiting for your decision (`to_decide`), Pending in all, Approved. Rows: site → `/sites/[id]`, items, reason, requested by, status + who decided / comment; Approve / Reject only on `can_decide` rows (the site's Operation Head, or a Super Admin) via `useMaterialRequestDecision()` (`components/MaterialRequestDecision.js`, shared with the site page's card: Approve confirmed; Reject → reason dialog, then confirmed) → `/material-requests/decide`. Sidebar badge = pending requests waiting for the user (`useMaterialRequestsToDecide()` in `lib/materialRequests.js`, polled every minute and after `materialRequestsChanged()`) |
| Add-on Work | `/addons` | api | Add-on Work → View (`addons.view`; menu under Site Execution, after Material Requests). Add-on work the sites' supervisors marked from the app — `POST /api/admin/addons/list` (tabs Waiting for Quotation / Quotation Made / Closed / All with `counts`; search by site / customer; branch tabs via `x-branch-id`; `?status=` preselects a tab). Header cards from `counts`. Rows: site → `/sites/[id]?tab=addons`, items (label from `addonItemLabel()`, "Not in the quotation" for other products), note, marked by, status + add-on quotation no. / client's answer / close reason; on open rows Make Quotation → (the site's Add-on Work tab, `can_quote` = Quotations → Add) and Close (`can_close` = Add-on Work → Close) via `useAddonClose()` (`components/AddonClose.js`, shared with the site tab: reason dialog, then confirmed) → `/addons/close` `{ id, reason }`. Sidebar badge = open requests (`useOpenAddons()` in `lib/addons.js`, polled every minute and after `addonsChanged()`). **Site page Add-on Work tab** (`?tab=addons`, tag = open count; `components/SiteAddons.js`, `useSiteAddons()` → `/addons/for-site` `{ can_quote, can_close, requests }`): each request's items (`AddonItems`: product with In quotation / New badge, area, colour, approx. sq.ft, remark), note, status, Close Without Quotation; then a quotation card per open / quoted request — `LeadQuotation` with `type="addon"` + `addonRequest` (`QUOTATION_TYPES.addon`, read with `/quotations/addon` `{ addon_request_id }`; Create pre-fills `QuotationForm` from the request's items at each product's `current_price` and sends `quotation_type: addon` + `addon_request_id`; numbered `…/AQ/0001`, no discount; client's answer as on the Final Quotation); once approved, Open Add-on Order → `orderHref(leadId, quotationId)`. The lead page shows the same card (`LeadAddons`) once the site has a request |
| Orders | `/orders`, `/orders/[leadId]` | api | Orders & Payments → View (`orders.view`; menu under Site Execution). `POST /api/admin/orders/list` (tabs Awaiting Order / Orders = `ordered`, search, branch tabs via `x-branch-id`), `/master` (`payment_types`, `order_stages` — `useOrderMaster()` in `lib/orders.js`). `/orders/[leadId]` = the lead's **Order & Payments** card (`components/OrderPayments.js`, also on the lead and site pages): `/orders/summary` — approved Final Quotation, then `components/OrderParts.js`: **Quotation Lines** (`items`: product, category, area, colour / pattern, sq.ft, rate, amount with the line's `discount_pct`, Ordered / Left, and the Sample — "Not needed", "Needed before ordering" or the uploaded files; Upload Sample on the row (Quotations → Edit) opens a dialog naming the line (product, area, colour, quantity, samples so far; closing it with files picked is confirmed) → `/orders/upload-sample` multipart, `sample_extensions` / `sample_max_files` from the master), the **order parts** placed so far (`orders`, each its own work order with its lines), and **Place Order** / **Place Another Order Part** (`orders.add`, confirmed; first part only once the advance is in; tick lines + quantity, defaults to what is left; lines waiting for a sample can't be ticked) → `/orders/create` `{ lead_id, note, items: [{ quotation_item_id, quantity }] }`; **Payment Schedule** (`plan.installments` from the API — Advance / Before dispatch (+ GST) / On progress / On handover (+ Remaining only when the terms don't cover the total, e.g. older orders), each with its own amount, received, balance and status Received / Due next / Upcoming; Record Payment pre-selects the instalment due next and suggests its balance; overall "received of grand total" progress bar; the token counts toward the advance), every payment; Record Payment (`payments.add`) → `/orders/record-payment`. Accounts reaches it here without Leads → View. Under it the **Delivery Challans** card (`components/OrderChallans.js`, also on the lead and site pages, once the order exists; `lib/challans.js`): `POST /api/admin/challans/for-order` (`orders`: per order part — the part, `can_dispatch` / `blocked_reason`, its `products`, challans with lines and the supervisor's confirmation photos), Create Challan for a part (`challans.add`, confirmed) → `/challans/create` `{ work_order_id, … }` — dispatch date, vehicle, driver, lines (a quotation product or "Other" + material, quantity, unit with `/challans/master` unit suggestions), "This is the last of <order>"; reloaded when Order & Payments changes (`onChanged`). Order stages go on to Partly dispatched (a challan, not the last part) / Dispatched / Delivered — or **Delivered — items short** while a short delivery is open. Each delivered challan shows Sent / Received / Short per line and an "N items short" badge; each open shortage (`open_shortages`) shows as a red note with **Send Missing Items** (`challans.add`) → the challan form pre-filled with the missing lines → `/challans/create` with `shortage_for_id` (allowed after the part is fully dispatched; the shortage closes when the supervisor confirms it); "Mark Fully Dispatched" per part (`can_complete`, `challans.add`, confirmed) → `/challans/complete-dispatch` `{ work_order_id }` when its last challan went out unmarked. Orders list shows each lead's parts (`orders`). The two cards reload each other (`onChanged`). Orders screen opens on the **Orders** tab, Awaiting Order second |
| Add-on orders | `/orders/[leadId]?quotation=<id>` | api | An approved add-on quotation is its own order: `OrderPayments` / `OrderParts` take `quotationId` and send `quotation_id` (`orderBody()` in `lib/orders.js`) on `/orders/summary`, `/record-payment`, `/create`, `/upload-sample` — its own lines, parts, payment plan (no token in its advance) and payments. Its advance is optional (`plan.advance_required` false — the site is ongoing): it can be ordered as soon as the client approves it; the schedule shows the advance as "Optional". The Final Quotation's card lists `addon_orders` (stage, total, Open →). Orders list: one row per approved quotation (`link`, "Add-on AQ/…" badge on `quotation_type: addon`). Payments list links an add-on payment (`quotation_id`) to its order and shows its quotation no.; Delivery Challans label add-on parts; Contractors offer approved add-on lines (`quotation_no`) |
| Payments | `/payments` | api | Payments → View (`payments.view`; menu under Site Execution). `POST /api/admin/payments/list` (tabs Pending / Received / Rejected / All with `counts`; header cards from `counts` — Waiting for confirmation / Received / Rejected; **no amounts are shown on this screen** (the client's accounts software holds them — Accounts checks a payment there by customer, type, reference and date; the API still returns `amount` / `amounts`); filters `search`, `payment_type`, `from_date` / `to_date`; branch tabs via `x-branch-id`; `?status=` preselects a tab), `/master` (`payment_statuses`, `payment_types` — `usePaymentMaster()` in `lib/payments.js`). Payment mode is not asked anywhere (amount, date, reference no., remark only). Every payment (token with the booking, the order's payments) is recorded **pending**; only received ones count. Recording a payment needs Payments → Add (`payments.add`: Record Payment on Order & Payments, and the token fields in `TokenFields` — hidden without it). Payments → Confirm (`payments.confirm`, Accounts; rows with `can_review`): Mark Received (confirmed, no amount in the dialog — runs what waited: books the lead for a booking token, moves the order on) / Reject (reason required, confirmed) → `/payments/review` `{ id, decision, remark }`. Status badge everywhere = `components/PaymentStatusBadge.js` (also in Order & Payments and Token & Booking, which note pending amounts / a booking waiting for Accounts) |
| Site stage form | `/sites/[id]/stage/[slug]` | partial | Not linked any more: shows a "stage forms aren't live yet" note with Back to site. The mock `StageForm` is still used by the Supervisor app (`/m/sites/...`). Needs: stage progress + each stage's form on the API (work order + payment terms, delivery challans, site readiness, contractors, DSR, final measurement / closure) |
| Branches | `/branches` | api | `POST /api/admin/branches/list`, `/create`, `/update`, `/status`, `/master` (country codes, `lead_managers`). Lead Manager dropdown = `lead_managers` with `all_branches` or this branch in `branch_ids`. Optional GST number (GSTIN format, not unique). Members link opens `/team?branch=<id>` |
| Departments | `/departments` | api | `POST /api/admin/departments/list`, `/create`, `/update`, `/status`; head dropdown from `POST /api/admin/team/master` (`users`) |
| Team members | `/team`, `/team/new`, `/team/edit/[id]` | api | `POST /api/admin/team/list` (separate `name` / `email` / `mobile` search in a filters box above the table), `/details` (one member, for the Edit page), `/create`, `/update`, `/status`, `/master` (departments, branches, roles, users — `users` also feeds the optional Reporting Manager dropdown). Add and Edit are their own pages, `/team/new` and `/team/edit/[id]` (`team.edit`; form in `components/TeamMemberForm.js`, shared by both); `?department=<id>` preselects the department on the list and on Add; `?branch=<id>` preselects the list's branch filter. Branch access per member: "All branches" checkbox (all-branch editors only) or ticked branches (others are offered only their own); changing it signs the member out (confirmed first). Branch tabs = `useBranchTabs()`. **Change Password** on each row (Super Admin only, not on their own row — `components/SetPasswordDialog.js`): new password + confirm, confirmed first → `/team/set-password` `{ id, new_password, confirm_password }`; the member is signed out everywhere and emailed (the password itself isn't sent) |
| Change password | `/account/change-password` | api | `POST /api/admin/account/change-password` (any role). Linked from the key icon next to Sign out in the sidebar footer (API sessions only). Supervisor app (`/m/profile`) still needs its own link when it moves to the API |
| Roles & Permissions | `/role-master`, `/role-master/new`, `/role-master/edit/[id]` | api | `POST /api/admin/roles/list`, `/details`, `/create`, `/update`, `/status`, `/master` (permission modules). Menus, page access and buttons follow `user.permissions` (see "Permissions drive the panel"). The form also sets the role's data scope (own / team / all — `data_scopes` from `/roles/master`); session `user.dataScope` carries it. Roles no longer carry branch access (moved to the member). Add and Edit are their own pages (form + permission matrix in `components/RoleForm.js`, discard-changes confirm on Cancel); the Super Admin role's Edit page shows a notice instead of the form |
| Architects | `/architects` | api | `POST /api/admin/architects/list` (search, `branch_id`, `status`), `/create`, `/update`, `/status`, `/master` (branches, country codes). The wireframe's "Leads Referred" / "Booked" columns are still left out — leads now store `architect_id`, so they need a count in `/architects/list`. Branch tabs = `useBranchTabs()` (the user's branches; "All My Branches" also lists architects with no branch) |
| Categories | `/categories` | api | `POST /api/admin/categories/list` (search, `type` main/sub), `/create`, `/update`, `/status`; Parent Category dropdown from `/categories/master` (active main categories, `useCategoryOptions()` in `lib/team.js`) |
| Lead Sources | `/lead-sources` | api | `POST /api/admin/lead-sources/list` (search, flat main + sub), `/create`, `/update`, `/status`; Parent Lead Source dropdown from `/lead-sources/master` (`useLeadSourceOptions()` in `lib/team.js`); the lead form reads lead sources from `/leads/master` instead |
| Lead Statuses | `/lead-statuses` | api | `POST /api/admin/lead-statuses/list` (search, `status`), `/create`, `/update` (name + `needs_follow_up`), `/status`. "Needs next follow-up date" tick (`needs_follow_up`) = moving a lead to that status asks for the next follow-up date (Followup, Contact in Future, …). The lead form, list filter and lead detail read statuses from `/leads/master` (`lead_statuses`). "Needs token amount" tick (`needs_token`, Booked) = moving a lead to that status needs the token (or Management's approval to skip it); Token column in the list. "Hide from call queue" tick (`hide_from_call_queue`, Dead / Lost) = its leads drop out of every Call Queue; Call Queue column in the list |
| Colors | `/colors` | api | `POST /api/admin/colors/list` (search by name / code, `status`), `/create`, `/update`, `/status`. Code is free text (hex, RAL …), shown as text. `/colors/master` (active `{ id, name, code }`, `useColorOptions()` in `lib/team.js`) is for product / quotation color dropdowns |
| Products | `/products`, `/products/new`, `/products/edit/[id]`, `/products/colors/[id]` | api | `POST /api/admin/products/list` (search, `category_id`, `status`), `/details`, `/create`, `/update`, `/status`, `/master` (`categories`, plus `sub_categories` of the sent `category_id` — `useProductMaster()` in `lib/team.js`). Add and Edit are their own pages (form in `components/ProductForm.js`, discard-changes confirm on Cancel); Edit loads the product with `/details`. Spec fields (coverage, thickness, kgs per sq.ft, dimensions — `PRODUCT_SPECS`) are optional free text. "Requires sample" tick (`requires_sample`) = Accounts can order it for a lead only once Sales uploads a sample on the lead's order (shown under the name in the list). Colors column (`color_count`) and a Colors action → `/products/colors/[id]`: tick the colors (active colors from the Color master via `useColorOptions()`, plus any since-deactivated ones the product keeps) and save the whole set at once — `POST /products/colors` (read, products.view) and `/products/colors/save` `{ product_id, color_ids }` (products.edit; read-only without it). "+ New color" on that page (colors.add) creates the color via `POST /api/admin/colors/create` and ticks it; Save Colors still saves the set |
| Site Settings | `/settings` | api | `POST /api/admin/settings/master` (option lists, WhatsApp events / languages, country codes, logo / favicon file types — `useSettingsMaster()` in `lib/team.js`), `/details` `{ group }` per tab (values in use + `sources`: saved / env / default / null), `/update` `{ group, ...fields }`, `/clear` `{ group, key }`, `/test-email`, `/test-whatsapp`, `/branding` (multipart `kind` + `file`, sent after a successful save). Tabs: General, Email (SMTP), Email Notifications, WhatsApp, Integrations, Security & Uploads — each its own form; leaving a tab with unsaved changes is confirmed. Secrets (SMTP password, WhatsApp / Meta tokens) are never returned: the field starts blank (blank on save keeps the stored one), its hint comes from `sources` ("Saved here" + Clear saved value / "Using the server's .env value" / "Not set"), and Clear is confirmed. Turning WhatsApp / Meta Lead Ads on or off is confirmed on save. WhatsApp status shows the number / name the API reads from Meta (`connected`, or `connected_error`); the webhook callback URL comes from the API (`webhook_url`). WhatsApp also has **New Lead Brochure** (`wa_lead_document`: the PDF in the API's uploads folder sent as the document header of the "A new lead is created" template, which the API sends to every new lead's mobile). `settings.view` opens the screen (read-only, fields disabled); `settings.edit` shows Save / Clear / test sends / Regenerate. Sales & Bookings tab: `token_min_amount` (minimum token to book), order payment terms `payment_advance_pct` / `payment_dispatch_pct` / `payment_progress_pct` / `payment_handover_pct`. Email Notifications also has `notify_orders`. Quotation tab: number prefix, GST rate, **Discounts & Approval** (`quotation_discount_enabled`, `quotation_discount_max_tentative` / `_final` — the per-line limit —, `quotation_discount_tentative_above_limit` (off = a Tentative line can't go above its limit; on = above it needs approval, like Final), `quotation_accounts_approval`; replaced the discount slabs), notes / terms / bank details (one per line; each quotation revision keeps a copy of what was in force). Email Notifications: `notify_approvals` |
| Notifications | `/notifications` | api | `POST /api/admin/notifications/list` (`unread_only` — All / Unread tabs), `/mark-read` (`ids`, or none = all). The wireframe's "Configured Notification Events" reference list is left out |
| Role-wise workflow | `/roles` | mock | |
| Supervisor home | `/m` | api | `POST /api/mobile/sites/list` (`SUPERVISOR_SITE_API`, `x-branch-id: all` = every branch of the supervisor): greeting from the session, counts (my sites / to measure / measured), "Needs your action" = sites without a measurement (→ the Measurement step), all sites (`MSiteCard`). The DSR / Site Check quick actions are gone until those steps are on the API |
| Supervisor sites | `/m/sites`, `/m/sites/[id]` | api | List: `/api/mobile/sites/list` (chips All / To measure / Measured). Detail: `/api/mobile/sites/details` (`useSupervisorSite()` in `lib/team.js`) — customer (tap-to-call), address, Operation Head, and the steps live so far (Measurement, Material Delivery, Extra Material, Daily Site Report — `dsr: { available, last_report_date, submitted_today }` from `/details`: locked until material is received, "Today's DSR due" / "Up next · Submit today's DSR" until it is in), then **Daily Site Reports (N)** by date (`useSiteDsrs(id)`, `components/DsrDateList.js`: each day with contractors · labour; tap a day to open its report under it — `DsrRows` compact — tap again to close; header link + Today's DSR / Open DSR → `/m/dsr/[id]`). Only sites the user supervises (Site → Assign Supervisor on the panel); others 404 |
| Supervisor Measurement step | `/m/sites/[id]/measurement` | api | Measurement form photo(s) + site photos (`components/MPhotoPicker.js` — camera or gallery, previews) + note → `POST /api/mobile/sites/measurement/submit` (multipart via `useSubmit().upload`, fields `MEASUREMENT_FIELDS`: `site_photos` 1–20, `measurement_form` 1–5, optional `inspection_checklist` 0–5 — a PDF or photos, picked with `MPhotoPicker allowPdf` (camera, or Gallery / PDF; a picked PDF shows as a file tile); `remark`). The panel's Measurement card and the app's version history show the checklist too. Each submit is a new version (replacing one in use is confirmed); the latest is shown, earlier ones collapsed below. Sales (lead assignees), the site's mover and Operation Head are notified |
| Supervisor Material Delivery | `/m/sites/[id]/delivery` | api | The site's challans from `/api/mobile/sites/details` (`challans`): each one on its way → **Check what arrived** (every line with what was sent and a Received box, pre-filled with the sent quantity; a short line turns red with "N short", and the note becomes required — "What's missing or damaged?"; sent as `items` JSON `[{ id, received_quantity }]`) + signed challan photo (required) + material photos (`MPhotoPicker`) + optional Material Delivery Checklist (`MPhotoPicker allowPdf` — a PDF or photos, `delivery_checklist`; shown on delivered challans here and on the panel's Delivery Challans card) + note → `POST /api/mobile/sites/delivery/confirm` (multipart, `CHALLAN_PHOTO_FIELDS`, confirmed); delivered ones with their photos. Site screen: Material Delivery step + "Confirm a delivery" next card; site cards and Home's "Needs your action" count `pending_deliveries` (`siteTaskHref()` in `components/MobileUI.js`). Dispatch notifications link here |
| Supervisor Extra Material | `/m/sites/[id]/materials` | api | `POST /api/mobile/sites/material-requests` (`MATERIAL_REQUEST_API` in `lib/materialRequests.js`, `x-branch-id: all`): `can_request` / `blocked_reason` (only once the client approved the Final Quotation and the order is placed), the approved quotation's `lines` (quoted / extra approved quantity), the site's `requests` with status and the Operation Head's answer. Form: an extra-quantity box per line (blank = not needed) + required reason → `/material-requests/create` `{ site_id, items: [{ quotation_item_id, quantity }], reason }`; the site's Operation Head is notified. Linked from the site screen's "Extra Material" step; a rejection notification links here |
| Supervisor Add-on Work | `/m/sites/[id]/addons` | api | `POST /api/mobile/sites/addons` (`ADDON_API` in `lib/addons.js`, `x-branch-id: all`): `can_request` / `blocked_reason` (once the client approved the Final Quotation), `areas`, the quotation's `lines`, the site's `requests` (status, add-on quotation, close reason). Form: a card per item — From quotation (pick a line; its area is suggested) or Other product (`Autocomplete` on `/addons/products`, Products master) — area, approx. sq.ft, remark; + Add Another Item; optional note → `/addons/create` `{ site_id, note, items: [{ quotation_item_id | product_id, area, quantity, remark }] }` (row errors `items.N…` under each card). Sales, the order team and the Operation Head are notified. The site screen's Add-on Work step uses `/details` `addons: { total, open }`; a close notification links here |
| Supervisor step form | `/m/sites/[id]/step/[slug]` | mock | Not linked any more (the site page lists only live steps); the mock `StageForm` stays for the steps still to build |
| Supervisor 50% Work Completed | `/m/sites/[id]/progress` | api | `work_progress` from `/api/mobile/sites/details` (`useSupervisorSite()`; `WORK_PROGRESS_API` in `lib/workProgress.js`): the latest report (status badge — pending / approved / rejected —, note, photos, the Operation Head's answer) and, when `can_request` (material in, none pending / approved), the form: optional note + site photos (`MPhotoPicker`, up to 10), confirmed → `POST /api/mobile/sites/work-progress/create` (multipart `photos`); otherwise "Not yet" with `blocked_reason`. The site screen has a "Handover" step after it (its `stage_label` while with the Operation Head or the client / Handed over · date / rejected — send again / `blocked_reason`), an amber "Handover — <stage>" note while it waits and a green "Site handed over" card once the client approved it. The site screen has a "50% Work Completed" step (Pending for approval / Approved · date / Rejected — report again / Mark it once half the work is done) and an amber "pending for the Operation Head's approval" note under the site header while it waits. A rejection notification links here |
| Supervisor Handover | `/m/sites/[id]/handover` | api | `POST /api/mobile/sites/handover/form` (`useHandoverForm()`, `HANDOVER_API` in `lib/handover.js`, `x-branch-id: all`): `can_request` / `blocked_reason` (the 50% work report approved, no delivery on the way, Final Quotation approved, none pending / approved), `lines` (the approved Final + add-on quotations' items), `latest`. The latest handover card (status badge, final vs quoted sq.ft per item and total, the sheet and the signed letter, Handover Letter (PDF), the Operation Head's answer); when `can_request`, the form in three cards: **1 · Final Measurements** — Handover Date (today, not in the future) and per item Area Names + Final Sq.ft (required) + Remark (row errors `items.N.<field>`); **2 · Handover Letter** — Received / Reviewed By and Client's Appreciation (optional), Get Handover Letter (PDF) → `/handover/letter` (the letter filled with the figures, base64) → `shareBase64File()` (`lib/download.js`: the phone's share sheet — WhatsApp, Print, Files — else a download); **3 · Upload & Send** — Final Measurement Sheet and Signed Handover Letter (`MPhotoPicker allowPdf`, required, up to 5 each — `HANDOVER_FILES`), note, confirmed → `/handover/create` (multipart, `items` JSON). The card shows the `stage` badge (`handoverStageTone()`), the Operation Head's answer, when it was sent to the client and the client's answer. A handover rejected by the Operation Head or not approved by the client has its figures pre-filled. Rejection notifications link here |
| DSR | `/m/dsr`, `/m/dsr/[id]` | api | List: `POST /api/mobile/sites/dsr/sites` (`DSR_API` in `lib/dsr.js`, `x-branch-id: all`) — the supervisor's sites that have received material (a challan confirmed delivered), each with "+ Add" or today's DSR submitted (`dsr.submitted_today`, `last_report_date`). Site: `/dsr/form` (`useDsrForm()`) → today's form, a card per contractor of the site (`contractors`, prefilled in order): Contractor (dropdown of the site's contractors — the same one may repeat), No. of Labour, Remaining Days to Complete (whole numbers), Remark, photos (`MPhotoPicker`, up to 5); a **Working / Absent / Complete** choice on each card — Absent (didn't work today: hides labour and photos, the remark becomes a required "Reason for Absence"; remaining days still asked; a red Absent badge in `DsrRows`, "N absent" in the date lists and the panel's Contractors card), Complete (complete as of today: hides remaining days, labour optional — "No. of Labour today (optional)", blank = 0 — and a green note that the contractor won't be in the next DSR form; "✓ Work complete" badge in `DsrRows`, "N completed" in the date lists; the panel's Contractors tab shows Status Working / Completed + date + by); "All contractors' work is complete" when none are left (`completed_count`), and the site screen's DSR step says so (`dsr.contractors_working`) → `/dsr/create` (multipart: `items` JSON `[{ site_contractor_id, is_absent, labour_count, remaining_days, remark }]`, row i's photos in `images_<i>`, confirmed first — one per site per day, never edited). Notes instead of the form when today's is in or the site has no contractors. Reports (N) below (`/dsr/list`, `useSiteDsrs()`): the same date-wise list as the site screen (`DsrDateList` — tap a day for its report: submitted by / when and the contractor rows of `components/DsrRows.js`, `compact`) |
| Supervisor alerts | `/m/notifications` | api | The supervisor's own notifications, the same as the panel's bell — `POST /api/admin/notifications/list` (`NOTIFICATION_API`, chips All / Unread, Show more up to 100), `/mark-read` (tap = read; Mark all read). Tapping opens the page in the app (`appLink()` in `lib/notifications.js`: `/m/…` links as they are, `/sites/<id>…` → `/m/sites/<id>`, others only marked read). Tab-bar Alerts badge = unread count from `useBellNotifications()` in `PhoneShell` (polled every minute, chimes on a new one) |
| Supervisor profile | `/m/profile` | api | Name, role, email and branches from the session (`useMyUser()`, `useMyBranches()`); Sign out (`signOut()` → `/m/login`) |

<!-- code-review-graph MCP tools -->
## MCP Tools: code-review-graph

**IMPORTANT: This project has a knowledge graph. ALWAYS use the
code-review-graph MCP tools BEFORE using Grep/Glob/Read to explore
the codebase.** The graph is faster, cheaper (fewer tokens), and gives
you structural context (callers, dependents, test coverage) that file
scanning cannot.

### When to use graph tools FIRST

- **Exploring code**: `semantic_search_nodes` or `query_graph` instead of Grep
- **Understanding impact**: `get_impact_radius` instead of manually tracing imports
- **Code review**: `detect_changes` + `get_review_context` instead of reading entire files
- **Finding relationships**: `query_graph` with callers_of/callees_of/imports_of/tests_for
- **Architecture questions**: `get_architecture_overview` + `list_communities`

Fall back to Grep/Glob/Read **only** when the graph doesn't cover what you need.

### Key Tools

| Tool | Use when |
|------|----------|
| `detect_changes` | Reviewing code changes — gives risk-scored analysis |
| `get_review_context` | Need source snippets for review — token-efficient |
| `get_impact_radius` | Understanding blast radius of a change |
| `get_affected_flows` | Finding which execution paths are impacted |
| `query_graph` | Tracing callers, callees, imports, tests, dependencies |
| `semantic_search_nodes` | Finding functions/classes by name or keyword |
| `get_architecture_overview` | Understanding high-level codebase structure |
| `refactor_tool` | Planning renames, finding dead code |

### Workflow

1. The graph auto-updates on file changes (via hooks).
2. Use `detect_changes` for code review.
3. Use `get_affected_flows` to understand impact.
4. Use `query_graph` pattern="tests_for" to check coverage.
