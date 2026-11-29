# Group Cards: technical notes and handover

Version 1.0.0 · schema 1. For whoever maintains the app after the Secretary who set it up. Read with the [README](../README.md) (setup and updates) and the [testing report](TESTING.md).

## Architecture

```
                         ┌──────────────── Google Sheet "WPS-PC Group Cards" (private) ───────────────┐
                         │ Cards · Messages · Classes · Occasions · Settings · Activity log           │
                         └───────────────▲──────────────────────────────────────────▲─────────────────┘
                                         │ Data.gs (only code that touches the Sheet)│
                              Cards.gs (rules, lifecycle, moderation, rollover)      │ Setup.gs (menu,
                                         │                                           │ Setup / repair,
                     Web.gs: doGet router + functions the pages call                 │ daily job, demo)
           ┌─────────────────────────────┴───────────────────────────┐               │
  PUBLIC deployment                                     ADMIN deployment        Sheet menu dialog
  Execute as Me · Anyone                                Execute as Me ·         (fallback dashboard)
  ?m=<token> → Contribute.html                          Anyone within domain
  ?r=<token> → Card.html                                → Admin.html, ?preview=<id>
```

- **One Apps Script project bound to one Sheet**, deployed twice. Both deployments run the same code; the difference is who Google lets in. The public one is open to anyone (families and teachers have no accounts). The admin one requires a wembleypc.org.au sign-in.
- **No external services.** Google Fonts (Nunito, Lato, Fraunces, Caveat, Playfair Display, Lora) is the only outside request the pages make, as with the volunteer roster. All artwork is inline SVG and CSS (`Designs.html`). No analytics or tracking.
- **Separation:** `Config.gs` constants and defaults · `Data.gs` data access · `Cards.gs` business rules · `Web.gs` HTTP layer and page API · `Setup.gs` operations · `*.html` presentation. `Designs.html` is shared by the family page, the card and the dashboard, so a card looks identical everywhere, including in print.
- **Patterns reused from the volunteer roster:** Sheet tabs read by column heading (never position); `Setup / repair` that only ever adds; settings rows with help text; brand tokens from the Brand Identity Guide v1.1; bearer-token links on an "Execute as Me / Anyone" web app; one daily trigger owned by one account (`JOBS_OWNER`); formula-injection guard on every cell write; menu functions refuse to run from a web page; Activity log.

## Security model

| Risk | Control |
|---|---|
| Someone finds or guesses a card | Each card has two **separate 256-bit tokens** (SHA-256 of three UUIDs + time, base64url, 43 chars): one for contributing, one for viewing. The bare public address shows "Link not found"; there is no list, search or sequential ID in any public URL. Contribution tokens are useless on the recipient page and vice versa. |
| Families seeing each other's messages | The family page receives only the card's public wording and a count (switchable). Messages are only sent to the recipient page, and only *Visible* ones for that card. Tested by scanning page output for other cards' content and tokens. |
| Admin access | Every admin function (`adm*`) calls `requireAdmin_()` first. It accepts only an identity **verified by Google** (`Session.getActiveUser()`), which is only present for signed-in users of the same Workspace domain, and only if the address is on *Settings › Administrators* (or is the owner). A secret URL grants nothing; anonymous callers have no identity at all. Refusals are logged (rate-limited). |
| Calling server functions from the browser console | Apps Script lets a page call any top-level function whose name doesn't end in `_`. Every such function is either: `doGet`, `submitMessage` (token-checked), an `adm*` function (admin-checked), a menu function (needs the Sheet UI) or `dailyCardsJob` (needs a real trigger ID). An automated test enumerates them all and calls each as an anonymous user. |
| Script / HTML injection | Pages build HTML only through `esc()`; boot data is JSON with `<`, `>`, `&`, U+2028/9 escaped. Messages that look like HTML are stored as text and held for review. |
| Spreadsheet formula injection | Free-text columns are plain-text formatted, and any value starting with `= + - @` (or tab/CR) gets Sheets' text apostrophe (`toCell_`), stripped again on read (`fromCell_`). CSV exports apply the same guard. |
| Invisible-character tricks | Zero-width and bidirectional override characters and control characters are removed; line breaks normalised. |
| Floods, bots | Hidden honeypot field (silently discarded); a message typed in under 3 s is asked again; limits per card (Settings, default 60 per 10 min), per device (6 per card per 10 min) and overall (1,500 per 10 min) using CacheService; a maximum per card (200); length limits (name 40, message 600, both configurable up to hard ceilings of 60 / 1,500). |
| Duplicate submissions | Each compose gets a client UUID kept with the draft across refreshes. The server, under the script lock, ignores a repeat of a submission ID, or the same words from the same name on the same card, and reports "already saved". The page retries automatically with the same ID after errors. |
| Simultaneous writes | All writes run under `LockService` script lock (`withLock_`, 20 s wait, flush before release). Admin card edits carry the last-modified time and are refused if someone else saved in between. |
| Changing finished cards | Lifecycle transitions are a fixed table (`TRANSITIONS`) checked on the server. Finalised and archived cards refuse edits and moderation until an admin explicitly chooses *Reopen for changes*. |
| Leaked links | *Replace link…* regenerates either token; the old one stops working immediately. Retention also replaces both tokens when it deletes a card's messages. |
| Data in the Sheet | The Sheet stays private (Setup warns if it is shared by link). Tokens, submission IDs and device IDs are hidden columns. No emails, surnames or accounts are collected from families; device IDs are random and truncated. |

**Residual risks (accepted):** links are bearer links (anyone a link is forwarded to can use it, as with the roster's coordinator links); Apps Script pages show Google's "created by another user" banner; Google Fonts requests reveal a visit to Google.

## Data model

All tabs are found by name and all columns by heading. IDs are stable strings, never row numbers.

**Cards** – `Card ID` (e.g. `C2026-014`, `CDEMO-003`), `School year`, `Occasion`, `Class ID`, `Class name`, `Year level`, `Recipient name`, `Card title`, `Invitation`, `Introduction`, `Closing message`, `Signed by` (blank = occasion wording), `Design`, `Deadline`, `Status`, `Contribute token`, `Recipient token`, `Demo`, `Created`, `Modified`, `Modified by`, `Opened`, `Closed`, `Finalised`, `Archived`, `Messages deleted`, `Notes`.

**Messages** – `Message ID` (time-based + random), `Card ID`, `Display name`, `Message`, `Style`, `Status` (Visible / Needs review / Hidden / Removed), `Flags`, `Submitted`, `Modified`, `Modified by`, `Original message` (kept on first edit), `Submission ID` (idempotency key), `Device` (12 chars of a random per-browser ID).

**Classes** – `Class ID` (e.g. `2026-ROOM12`), `School year`, `Year level`, `Class name`, `Teacher name`, `Additional recipients`, `Class rep`, `Class rep contact`, `Active`, `Notes`, `Created`, `Modified`. One row per class per year, so history is kept.

**Occasions** – wording templates with `{Recipient} {Class} {Year} {PCName} {School}` placeholders, a default design and an Active flag. Seeded once; then owned by the committee.

**Settings** – `Setting | Value | Help`, defaults in `Config.gs`. **Activity log** – `Timestamp, User, Action, Card ID, Details, Level` (Info / Warning / Error).

Card text is stored blank unless an admin writes their own, so a corrected recipient name flows into the wording automatically.

## Lifecycle rules (`TRANSITIONS` in Config.gs)

`open`: Draft/Closed → Open (refused if the deadline has passed) · `close`: Open → Closed · `finalise`: Open/Closed → Finalised (refused while any message *Needs review*, or with no visible messages unless `allowEmpty`) · `revise`: Finalised → Closed · `archive`: any → Archived · `restore`: Archived → Finalised (if it was finalised) or Closed (refused once messages are deleted).

A card stops taking messages at the end of its deadline day (Perth time), whatever its status says; the daily job then marks it Closed.

## Daily job and retention

`dailyCardsJob` runs at about 6am from one time trigger, owned by the account that ran Setup. It closes past-deadline cards and applies retention: messages of cards archived longer than *Delete archived card messages after (months)* (24) are deleted and both tokens replaced; removed messages older than *Delete removed messages after (days)* (30) are deleted; log rows older than *Keep activity log for (months)* (24) are deleted. At most 400 message rows go per run, so a large clean-up spreads over a few days. **P&C Cards › Run daily tidy-up now** runs it by hand.

## Extending

- **New occasion:** a row on the Occasions tab. No code.
- **Visual style:** the pages follow the P&C information flyer (*PC Flyer 2027 K-6*, Brand Assets): colours `--fl-*` and the `.fl-head`, `.fl-panel`/`.fl-tab`, `.fl-yellow` and `.fl-deco` components in `Common.html`, and the flyer accents in `BRAND` (Config.gs). Change them there to restyle every page at once.
- **New design:** add an entry to `DESIGNS` (Config.gs) and a `.gc-<key>` block plus a `DESIGN_ART.<key>` function in `Designs.html`.
- **New message colour:** add to `MESSAGE_STYLES` and `.gc-s-<key>` rules.
- **Photos / drawings:** add an `Attachment` column to Messages and a Drive folder; the moderation flow and `publicMessages_` are where they would plug in.
- **Reminders / scheduled finalisation:** extend `runDaily_()`; the Opened/Closed/Finalised timestamps are already recorded.
- **Class rep self-service:** a third token per card (or per rep) in the roster's coordinator-link style, with its own `cr*` functions that check it.
- **Multiple recipients:** already supported as names joined on one card; separate cards per person come from *Additional recipients* + a second occasion.

## Limits and quotas

- Apps Script allows about **30 simultaneous executions** per user; both deployments run as the owner. If a whole school opens links at the same moment some page loads may need a second try; the family page retries a send three times automatically and never duplicates. In practice WhatsApp links are opened over hours.
- Each page view reads the Cards tab and two columns of Messages. Comfortable for tens of thousands of messages; retention keeps the tabs small.
- Script lock waits up to 20 s. Sending is typically under 2 s.

## Handover

The app belongs to the **secretary@wembleypc.org.au** account, not a person. If that account passes to the new Secretary, nothing changes: hand over this guide and add the new committee to *Administrators*.

If it must move to another account:
1. Outgoing owner: **P&C Cards › Stop automatic jobs (handover)**.
2. Share the Sheet with the new owner (edit) or transfer ownership.
3. New owner: **Setup / repair**, then create **two new deployments** (README steps 6–7) and put the new addresses in Settings. Old links stop working when the old deployments are archived, so do this between campaigns, or keep the old deployments until finalised cards have been sent.

## Backup and recovery

- **Version history:** File › Version history in the Sheet restores any earlier state (e.g. after an accidental bulk change).
- **Snapshot:** **P&C Cards › Make a backup copy** saves a dated private copy to Drive. Before each campaign and before installing an update.
- **Export:** *Download messages* per card, or File › Download › .xlsx for the whole Sheet.
- **Rebuild from scratch:** new Sheet (Perth time zone), paste the files, Setup / repair, two deployments, Settings. To bring data back, copy the rows of each tab from a backup into the same tabs (headings must match); tokens travel with the rows, so links work again once the new public address is in Settings — but the address itself changes, so links already sent with the old address won't. Prefer restoring via Version history.

## Code updates without data loss

Updates replace code only. `Setup / repair` (`ensureSchema_`) then adds missing tabs, missing headings (at the end) and missing settings, never removing or overwriting data or edited values, and records `APP_VERSION` / `SCHEMA_VERSION` (Script Properties and the *App version* setting). Future schema changes that need data migration should check `SCHEMA_VERSION` there and migrate idempotently. Tested: see *Setup & updates* in the testing report.

## Running the tests

```
cd pc-cards
node tests/run-tests.js      # server workflow tests against an in-memory Apps Script mock
node tests/ui-tests.js       # browser tests (needs Playwright + Chromium); writes docs/screenshots and docs/samples
```

`tests/gas-mock.js` imitates the Sheet, LockService, CacheService, PropertiesService, Utilities, Session, ScriptApp and HtmlService closely enough to run the real `.gs` files unmodified. It records any cell that Sheets would have turned into a formula.
