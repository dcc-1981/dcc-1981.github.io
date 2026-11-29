# Group Cards: testing and validation report

Version 1.0.0 · tested 29 November 2026.

## Summary

| | Result |
|---|---|
| Server workflow tests (real `.gs` code on an in-memory Apps Script mock) | **35 / 35 passed, 1,014 checks** |
| Browser tests (real pages in Chromium: iPhone 13 and 1366×900 desktop) | **27 / 27 passed** |
| Live Google Workspace deployment | **Not done here.** No access to the P&C's Apps Script from this environment. See *Still to validate on the live system* below. |

**How it was tested.** The application code was run unmodified in Node against `tests/gas-mock.js`, which imitates Sheets (values by row and column, plain-text apostrophes, and a record of any cell Sheets would turn into a formula), LockService, CacheService, PropertiesService, Utilities, Session (signed-in user), ScriptApp triggers and HtmlService templates. `tests/ui-tests.js` serves the pages exactly as `doGet` renders them and replaces `google.script.run` with a shim that calls the same server functions over HTTP. It can also fake a dropped connection, so retries are exercised for real.

What the mock **can't** prove: Google's own behaviour (deployment access settings, `getActiveUser` identity, quotas, permission screens, the iframe Apps Script wraps pages in, real concurrent executions). Those are in the manual checklist.

## Test data

- **A full school:** 32 classes (Kindy to Year 6, 2–5 rooms per year level) imported from a pasted register with a heading row; 32 cards bulk-created.
- **Demonstration data** (`Load demonstration data`): 6 classes and 6 cards in school year **DEMO**, one per lifecycle stage, including a 32-message card and a card with two held messages. Marked `Demo = Yes`, hidden on the dashboard unless *Show demo cards* is ticked, removed completely by *Remove demonstration data*. Demo names are fictional.
- **Showcase cards** (browser tests only): one finalised 32-message card for each of the five designs.

## Server workflow tests

| Test | Checks | Result |
|---|---|---|
| **Setup & updates** | | |
| Setup / repair creates every tab, heading, setting and occasion | 11 | Pass |
| Running Setup again changes nothing and never duplicates | 2 | Pass |
| Code update with a new column and setting keeps existing data and values (non-destructive upgrade) | 5 | Pass |
| Configuration checks spot missing addresses, outside admins, public sharing and wrong time zone | 6 | Pass |
| **Bulk creation** | | |
| Importing a 32-class register (with heading row) and importing it again updates, never duplicates | 7 | Pass |
| Bulk-creating a card for every class (32) is idempotent and tokens are strong and distinct | 9 | Pass |
| Classes without a teacher name are reported, not given a blank card; additional recipients can be included | 3 | Pass |
| **Contributions** | | |
| A single card takes 35 messages, short and long (600 characters), in order | 39 | Pass |
| Over-long, empty and nameless messages are refused on the server | 7 | Pass |
| **Duplicates** | | |
| Repeated taps, refreshes and retries with the same submission ID save exactly one message | 5 | Pass |
| When the server is busy the page is told to retry, and the retry still saves only one | 5 | Pass |
| **Concurrency** | | |
| Many cards taking messages at once: 640 messages across 32 cards land on the right cards | 705 | Pass |
| **Security** | | |
| Script, HTML and formula injection are stored as plain text and flagged; nothing becomes a formula | 9 | Pass |
| Invisible and control characters are removed; line breaks are kept | 2 | Pass |
| Links, emails, phone numbers and watch words are held for review; "Hold for review" holds everything | 13 | Pass |
| Bots: the hidden field silently discards, too-fast typing is asked again, rate limits stop floods | 6 | Pass |
| A card is full at "Max messages per card" | 1 | Pass |
| **Links** | | |
| Invalid, malformed and swapped tokens are not found, and say nothing about any card | 11 | Pass |
| Draft, closed, past-deadline and finalised cards refuse messages (server-side) | 6 | Pass |
| **Lifecycle** | | |
| Only allowed transitions happen; finalise needs reviewed messages; finalised content is locked until reopened | 16 | Pass |
| Bulk finalise reports which cards were skipped and why | 2 | Pass |
| Daily job closes past-deadline cards; it cannot be started from a web page | 5 | Pass |
| **Admin access** | | |
| Every admin function refuses anonymous, outside and unlisted users; listed admins get in | 58 | Pass |
| Every function a page could call is guarded (inventory of public entry points) | 2 | Pass |
| Admin pages: dashboard and previews need a signed-in administrator | 5 | Pass |
| Two admins editing the same card: the second save is refused, not silently overwritten | 2 | Pass |
| **Privacy** | | |
| The family page shows no messages; the recipient page shows only its own visible messages | 16 | Pass |
| Recipient links can be replaced (old one dies), survive archiving if allowed, and end at retention | 10 | Pass |
| Contribution links can be replaced; the old link stops accepting messages immediately | 3 | Pass |
| **Moderation** | | |
| Approve, hide, edit (original kept), remove, restore and delete permanently | 8 | Pass |
| Removed messages are deleted for good after the retention period | 3 | Pass |
| **Distribution** | | |
| Distribution-ready family and teacher link registers | 8 | Pass |
| **Rollover** | | |
| Next year: copy classes, change a teacher, bulk-create, archive last year — no code changes, old cards untouched | 8 | Pass |
| **Demo data** | | |
| Demonstration data is marked, kept apart and removed completely | 9 | Pass |
| **Dashboard** | | |
| Card list gives counts, review badges, low-contribution flags and links | 7 | Pass |

## Browser tests

| Test | Detail | Result |
|---|---|---|
| No sideways scrolling on phone: family page | 390 px content in 390 px screen | Pass |
| Sending within 3 seconds of starting is asked again, not saved | "Please check your message, then tap Send again." | Pass |
| Double and triple taps on Send save exactly one message | 1 saved | Pass |
| A lost connection after saving is retried safely (no duplicate) | Page reports it was already saved | Pass |
| An unsent message survives a page refresh | | Pass |
| Closed card shows a friendly closed message and no form | | Pass |
| Unknown family link shows "Link not found" | | Pass |
| The bare public address shows no directory of cards | | Pass |
| Calling an admin function from the family page is refused | "You need to be signed in as a P&C administrator to do this." | Pass |
| Teacher card shows every visible message (each of 5 designs) | 32 notes | Pass ×5 |
| No sideways scrolling on phone: teacher card (each design) | 390 px | Pass ×5 |
| PDF: A4, cover on its own page (each design) | 5 pages for 32 messages | Pass ×5 |
| Dashboard lists the cards, archived ones hidden by default | 10 rows | Pass |
| Admin reviews held messages and finalises from the dashboard | Finalised | Pass |
| Copy all family links gives a distribution-ready list | | Pass |

**Print and PDF.** Sample PDFs for all five designs with 32 messages are in [`docs/samples`](samples/). Each is 5 A4 pages: the cover alone on page 1, then two columns of notes. On visual inspection of every page, no note is split across a page or column break and nothing is cut off; short and 500-character notes sit together cleanly; the closing message stays in one piece.

**Screenshots** of every screen are in [`docs/screenshots`](screenshots/) (family page, all five designs on phone and desktop, PDF pages, dashboard, moderation, create, classes, links).

## Defects found and fixed during testing

| Found | Fix |
|---|---|
| A teacher called e.g. "Mrs A Teacher" on the first pasted line made the import treat that line as a heading row and skip it | Heading row now recognised only when cells are exactly "Class/Room" and "Teacher/Teacher name" |
| School-wide flood limit (600 per 10 min) could refuse genuine messages if every class was messaged at once | Raised to 1,500 per 10 min; the per-card and per-device limits do the real protecting |
| Demo classes couldn't be viewed on the Classes tab | DEMO year now listed |
| "Select all" box unticked itself after re-drawing the list | Now reflects the selection |
| Contemporary design's rings crowded the emblem on phones; Classic flourish overlapped the class line on the family page; Botanical footer collided with the vine; year on the cover wrapped on its own; Botanical title inherited navy | Design CSS adjusted; re-checked by screenshot |
| Print button covered card text at the top on phones | Moved to the bottom corner on small screens |
| The 98 KB P&C logo was too big for one cache entry, so it was read from Drive on every page view | Logo cached in pieces for six hours |
| *Restyle to the P&C information flyer:* "Link not found" page was missing its own mobile viewport; school line clipped a corner circle; grey "Draft" label invisible on pale-blue panels | Fixed and re-checked by screenshot |

## Still to validate on the live system

These depend on Google's platform and must be checked once after deployment (about 20 minutes). Use a computer signed in as secretary@ plus a phone that is **not** signed in to any wembleypc.org.au account.

| # | Check | Expected |
|---|---|---|
| 1 | Setup / repair from the Sheet; accept the permission screens | Six tabs; "Setup / repair finished"; Apps Script › Triggers shows one `dailyCardsJob` |
| 2 | Two deployments from one project: Public (*Anyone*) and Admin (*Anyone within wembleypc.org.au*) | Both offered and saved with different access |
| 3 | Open the admin address in a private window | Google sign-in page; after signing in as an administrator, the dashboard; as a non-listed wembleypc.org.au account, "Can't open the dashboard" |
| 4 | Open the admin address while signed in to a personal Gmail only | Google refuses access |
| 5 | Load demo data; copy Room 12's family link; open it on the phone (from WhatsApp) | Card cover and form appear with no sign-in; no other messages visible |
| 6 | Send a message, then tap Send twice quickly on a second one | Each saved once (Messages tab) |
| 7 | Type `=1+1` as a name | Messages tab shows the text `=1+1`, not 2 (with or without a visible apostrophe) |
| 8 | Open the public address with nothing after `/exec` | "Link not found" |
| 9 | Finalise the card; open its teacher link on the phone; Print / Save PDF | Card displays; iOS/Android share a PDF; Chrome desktop *Save as PDF* gives the cover on page 1 and unsplit notes |
| 10 | Replace the teacher link | Old link: "Link not found"; new link works |
| 11 | P&C Cards › Open admin dashboard (Sheet menu) | The dashboard opens in a dialog |
| 12 | After 6am the next day, a card whose deadline was yesterday | Status Closed; Activity log entry |
| 13 | Remove demonstration data | All DEMO rows gone; nothing else touched |
| 14 | Install an update (re-paste one file, New version on both deployments, Setup / repair) | Links unchanged; data unchanged; dashboard shows the version |
| 15 | With a class's WhatsApp group, ask 10+ parents to submit within the same few minutes | All saved once each; no errors shown |

Record the date and result of each against this table when done.
