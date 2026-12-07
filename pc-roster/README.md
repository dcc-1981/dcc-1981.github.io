# P&C Volunteer Roster (Google Sheet + Google Forms)

**Live version:** Apps Script Version 10, from commit e9ab15e (23 Nov 2026). The code on `main` is the live code. When you deploy a new version, update this line in the same change.

A volunteer roster that runs from one Google Sheet. Event coordinators use a simple page on their phone (no spreadsheet, no log-in): set up an event or copy last year's, share the link, and see who's coming. Families sign up on a Google Form and can cancel their own spot. Confirmations and reminders send themselves, thank-you notes are drafted for review, and the hours go into the P&C's stats.

## What it does

| | |
|---|---|
| **Bring a plate** | A second kind of event: families say what they'll bring. The form shows what's covered by category, with counts and diet tags (GF, NF…) but never names. Categories, diet tick boxes, notes and extra questions can be set per event. See *Bring a plate* below. |
| **Coordinator page** | Each coordinator gets a personal link. From it they create events (three steps, or copy last year's), publish the sign-up form, copy a ready-made message for WhatsApp or the newsletter, see who's in each slot, add walk-ups, remove people, move people off the waitlist, and close sign-ups. They only see their own events. |
| **Volunteer self-service** | Confirmations and reminders include a "Cancel or check my spot" link. Cancelling reopens the spot on the form and tells the coordinator straight away. |
| **Coordinator updates** | One short email a day, only when something has changed (new sign-ups, cancellations). If spots are still open a few days before the event, the email includes a message ready to share. |
| **Sign-ups** | Sign-up forms are open to anyone with the link. No Google account needed. One Google Form per event, built from that event's slots. Each slot shows how many spots are left. Full slots disappear from the form, and the form closes itself when everything is full. |
| **Templates** | Start a new event from a saved template (a fresh setup includes *Showcase cake stall* and *Showcase sausage sizzle*) or copy any past event. Slot dates move to the new date automatically. Any event can be saved as a template. |
| **Quick shifts** | "Add shifts" turns a block of time into shifts, e.g. BBQ 8am–2pm in 2-hour shifts with 3 people each. |
| **Custom questions** | Each event can ask extra questions, e.g. "Can you bring a plate? [Yes\|No]". |
| **WWC (off)** | Volunteers don't need a Working with Children card (only paid canteen staff do, and they aren't rostered here), so no form asks for one. It can be switched on per event type if the rules ever change. |
| **Hours** | Worked out from slot times. You can change *Actual hours* or set *Attended = No* before finishing an event. |
| **Thank-yous** | After each event, a short, plain thank-you note is saved in Gmail Drafts for each volunteer. It's signed by the event coordinator and reads like a personal email. Nothing is sent without you. |
| **Stats** | Hours, unique volunteers and shifts by year, by event type and by event. Each volunteer's running total is on the Volunteers tab. |
| **Daily check (7am)** | Prepares reminders, finishes past events, notices free spots with a waitlist, flags WWC issues, and emails you a short summary only when something needs attention. |

## One-time setup (about 15 minutes)

Already running? There are two maintenance guides in the P&C Google Drive (Governance › 7. Claude › Handbook): **Looking After It with Claude** (ready-to-paste prompts for updates, health checks, coordinators and AGM numbers) and the **Maintenance Guide (manual)**, which covers the same jobs by hand plus troubleshooting, handover and rebuilding from scratch. The steps below are for a first-time setup.


1. Create a new Google Sheet in the P&C's Google account, e.g. *P&C Volunteer Roster*.
   Check **File › Settings › Time zone** is *(GMT+08:00) Perth*.
2. Open **Extensions › Apps Script**.
3. In the editor:
   - Replace everything in `Code.gs` with the contents of [`Code.gs`](Code.gs).
   - Click **+ › HTML**, name it `NewEvent` (without `.html`), and paste in [`NewEvent.html`](NewEvent.html).
   - Click **+ › HTML**, name it `AddShifts`, and paste in [`AddShifts.html`](AddShifts.html).
   - Click **+ › HTML**, name it `Coordinator`, and paste in [`Coordinator.html`](Coordinator.html).
   - Click **+ › HTML**, name it `Manage`, and paste in [`Manage.html`](Manage.html).
   - Click **Project Settings** (cog icon), tick **Show "appsscript.json" manifest file**, then go back to the editor and replace `appsscript.json` with [`appsscript.json`](appsscript.json).
   - Click **Save**.
4. Go back to the sheet and reload it. A **P&C Roster** menu appears.
5. Click **P&C Roster › Setup / repair**. Google will ask you to authorise the script. It needs access to the sheet, Forms (to build sign-up forms), Gmail (to save drafts and send confirmations) and triggers (for the daily check). Click through "Advanced › Go to project" if Google warns that the app isn't verified. That's normal for your own scripts.
6. Check the **Settings** tab: P&C name, sender name, admin email and email wording. Add the **Facebook page link** so it appears in the email and form footers.
7. **Publish the coordinator page.** In Apps Script click **Deploy › New deployment**. Click the cog next to *Select type* and choose **Web app**. Set *Execute as* to **Me** and *Who has access* to **Anyone**, then click **Deploy** (authorise if asked). Copy the **Web app URL** (it ends in `/exec`) into **Settings › Coordinator page address**.
   - "Anyone" is needed so that coordinators and families can open their links without logging in. Each link carries a long secret code, so only people you've given a link to can see anything.
   - If *Anyone* isn't offered, your Google Workspace admin has blocked sharing outside wembleypc.org.au. Ask them to allow it for Apps Script web apps.
8. **Give coordinators their links.** Add each coordinator's name and email on the **Coordinators** tab, then click **P&C Roster › Coordinator links & welcome emails**. It makes their personal links and drafts a short welcome email to each person for you to send. To stop a link working, set *Active* to **No**.
9. Make the branded master form (once). See *P&C branding* below.

**When the code is updated:** paste the new files in as before (including `appsscript.json` if it changed), then **Deploy › Manage deployments**, click the pencil, set *Version* to **New version** and click **Deploy**. The page address stays the same, so coordinators' links keep working. Then run **Setup / repair**.

> Run Setup from the account that should own the drafts and send the emails, ideally a shared P&C account rather than a personal one. The daily check and the thank-you drafts run as that account.

## Who does what

| Person | What they do | Code? |
|---|---|---|
| **Secretary (you)** | The one-time setup, plus pasting in any code updates | Yes, once |
| **Event coordinators** | Use their **coordinator page link**: set up events, share the link, see who's coming, add or remove people | **No.** They don't need the Sheet or a Google log-in. |
| **Families** | Fill in the sign-up form, and cancel their own spot from the link in their email | No |

- Everything from the coordinator page runs as the Secretary's account. All emails come from it, forms are saved in its Drive, and thank-you drafts land in its Gmail for you to send.
- Coordinators only see events where they're the coordinator. The Sheet, the volunteer register and the stats stay with you.
- The page shows a small Google banner saying it was "created by another user". That's normal for these pages.
- You can still do everything from the Sheet's **P&C Roster** menu yourself.
- Only the Setup account runs the automatic jobs. If someone else runs **Setup / repair**, it checks the tabs but won't start a second set of jobs, because that would send duplicate emails.
- **Handover to a new Secretary:** the outgoing Secretary runs **P&C Roster › Stop automatic jobs (handover)**. The new Secretary then runs **Setup / repair** straight away from their own account.

## Running an event (coordinators, on their page)

1. Tap **+ New event**. Enter the name, date and place, pick a template or an earlier event under *Start from*, and adjust the slots. Each slot is a job, a start and finish time, and how many people.
   - **Running later or earlier?** Change the start of the day's *first* slot and every other slot that day moves by the same amount, keeping its length. Changing any other slot changes only that slot.
   - **Time checks:** a slot that finishes before it starts can't be saved. Overlaps, gaps and duplicates within the same job show a warning with **Save anyway**, because they're often planned. Different jobs at the same time are never flagged.
   - **People already booked:** if their slot moves, the page lists them before saving. With **Email them about the new time** ticked (the default), each volunteer gets one email straight away listing their new and old times, with their cancel link. Only upcoming slots and active sign-ups are emailed. If an email can't be sent, the page says so, so the coordinator can tell that person another way. The coordinator's next daily update records how many were sent.
2. Tap **Publish sign-up form**, then **Copy message to share** and paste it into WhatsApp or the newsletter.
3. Open the event any time to see who's in each slot. Use **+ Add someone**, **Remove**, **Add to slot** (for the waitlist) or **Close sign-ups**.
4. After the event, tap **Didn't come?** for anyone who couldn't make it. Thank-you notes are prepared automatically for the Secretary to send.

## Running an event (from the Sheet)

1. **P&C Roster › New event…** Enter the name, type, date, location and coordinator. Under *Start from*, pick a template or a previous event. Leave *Create the sign-up form straight away* ticked.
2. Copy the **sign-up form link** into the newsletter, Facebook or class WhatsApp groups. The link is also on the Events tab.
3. Need changes? Edit rows on the **Slots** tab, or use **Add shifts to an event…**, then click **P&C Roster › Create / update sign-up form** with the event's row selected. Existing sign-ups are kept.
4. Sign-ups appear on the **Sign-ups** tab as they come in. Use **Show only the selected event's slots & sign-ups** to focus on one event.
5. **After the event**, fix anyone who didn't turn up (*Attended = No*) or whose hours were different (*Actual hours*). Then either:
   - wait, and the daily check will finish the event and draft the thank-yous the day after (adjust this under *Thank-you days after event*), or
   - use **P&C Roster › Finish event & draft thank-yous** straight away.
6. Open **Gmail › Drafts**, read through the thank-yous and send them.

**Checking times from the Sheet:** **Add shifts to an event…** and **Refresh counts, forms & stats** list any slot time problems for upcoming events, including rows typed straight into the Slots tab. They're reported, never changed automatically.

### Cancellations and the waitlist
- Volunteers usually cancel themselves from the link in their email. The spot goes back on the form and the coordinator is told.
- To cancel someone from the Sheet, set their *Status* to **Cancelled** and click **Refresh counts, forms & stats**. The spot goes back on the form.
- If a slot fills while someone has the form open, they're added as **Waitlist** and told so. The daily summary tells you when a spot opens for someone on the waitlist. Change their status to **Confirmed** and let them know.

### Big events: group (BCC) emails
For events with lots of volunteers, such as a disco with several sessions and 70 helpers, switch on **group emails**. You can do this for one event (New event dialog, or the *Group emails* column on the Events tab) or for everything (*Group emails* in Settings).

| Email | Personal mode | Group mode |
|---|---|---|
| Sign-up confirmation | Sent automatically to each person | The same. It's automatic and confirms their own slots. |
| Reminder | One per volunteer | **One per session** (same start and finish time), to that session's volunteers in BCC. It lists the session's roles. |
| Thank-you | One short note per volunteer ("Hi Ann, …") | **One short note for the whole event** ("Hi everyone, …"), to everyone who attended in BCC. |

Group emails are addressed to the *Public email* (hello@wembleypc.org.au) with volunteers in **BCC**, so nobody sees anyone else's address. Replies go to the event coordinator. Lists bigger than *Group email size limit* (450) are split into several drafts to stay under Gmail's per-message limit. The wording is under *Group reminder…* and *Group thank-you…* in Settings.

**Sending from hello@:** drafts are saved in the account that ran Setup. To send them *from* hello@wembleypc.org.au, add it as a "Send mail as" address in that Gmail account, then pick it in the From field before sending.

### Bring a plate
For events where families bring food or drink rather than doing shifts.

- **Creating one:** in **P&C Roster › New event…** choose *Kind of sign-up: Bring a plate*, or tap **+ New event › Bring a plate** on the coordinator page. Enter the name, date, start time and place. There are no slots.
- **Per-event settings** (New event window, the coordinator page's *Edit event*, or the Events tab columns *Plate categories*, *Diet options*, *Plate notes* and *Extra questions*):
  - *Plate categories*: comma-separated, default `Sweet, Savoury, Drinks, Other`. Add a note after a colon, e.g. `Savoury: Rooms 23 & 24, Sweet or fruit: Rooms 15 & 25`. The note shows in the form's choice and in the "What's covered" list.
  - *Diet options*: comma-separated tick boxes, default `Gluten free, Nut free` (`None` removes the question). The list shows short codes (GF, NF, V, VG, DF…) with a key line underneath.
  - *Plate notes*: free text shown in the form description (above "What's covered") and in the confirmation and reminder emails (or wherever `{PlateNotes}` is placed in those templates).
  - *Extra questions*: same format as timeslot events, e.g. `*Which room is your Year 5 child in? [15|23|24|25]`. Answers show on the coordinator page, the print view, Copy list, Download CSV and the Plates tab's *Extra answers* column.
  - Saving on the coordinator page, or **Create / update sign-up form** after editing the Events tab, updates the existing form. Blank cells mean the defaults, so older events are unchanged.
- **The form** asks for first and last name, a category, what they're bringing, the diet tick boxes, any extra questions and an email address (required, for the confirmation and reminder). It's published, open to anyone with the link, and only the owner can edit it, like every other sign-up form.
- **What's covered:** a Google Form can't show a live list, so its description is rewritten after every entry. It lists each category with a count (so "Savoury (0): nothing yet" stands out), each item and its diet codes. **Names and emails never appear.**
- **Duplicates** aren't blocked. Parents are asked to check the list first. If something similar is already listed, the confirmation email mentions it, and the coordinator's list marks it *Similar to…*.
- **Coordinators** see the full list on their page (name, category, item, diet, extra answers, email), sorted by category, last name or newest. They can edit or remove an entry (the form's list updates straight away), **Print** a tick-list for the day, **Copy list** into a spreadsheet, or **Download CSV**. Emails disappear from their view after *Hide contact details after (days)*, as with timeslot events.
- **Emails** go to everyone with an address on their entry (every form sign-up now has one): a confirmation, and a reminder *Plate reminder days before* (default the day before), using the *Reminder emails* setting. The coordinator's daily update lists new plates and flags empty categories close to the day.
- **Data:** entries live on their own **Plates** tab, so they never affect timeslot hours, the Volunteers tab or Stats. Removed entries stay there marked *Removed*. If you change a row on the Plates tab by hand, run **Refresh** to update the form's list.

### Working with Children (WWC) checks
- Off by default. Volunteers at P&C events and in the canteen don't need a WWC card; only paid canteen staff do, and they aren't rostered through this tool.
- If that ever changes, list the event types in *WWC required for types* in Settings (e.g. `Canteen`). Those forms will then ask for a card number and expiry date. A missing or expired card marks the sign-up **Pending WWC** and flags it to you and the coordinator, and the daily summary lists cards that are about to expire.

## Customising

**Extra questions** (Events tab *Extra questions* column, the New event dialog, or a template's first row). Put one question per line, or separate them with `;`:

```
Can you bring a plate to share? [Yes|No]
*Do you hold a current RSA? [Yes|No]
T-shirt size
```
`*` makes a question required. `[a|b|c]` makes it a multiple-choice question; without brackets it's a short-answer question. Answers show in the *Answers / notes* column. After changing questions, click **Create / update sign-up form**.

**Templates tab.** Each row is one slot. *Day offset* is the number of days after the event date (0 = same day, 1 = next day…). Edit, add or delete rows freely, or use **Save selected event as a template…**

**Event types.** Edit *Event types* in Settings, then run **Setup / repair** to update the drop-down.

**Emails.** All subjects and wording are on the Settings tab. Placeholders:
`{FirstName} {Name} {EventName} {EventDate} {Location} {Shifts} {Hours} {Coordinator} {CoordinatorEmail} {SenderName} {PCName}`

| Setting | Options |
|---|---|
| Send sign-up confirmations | Yes / No |
| Send time-change emails | Yes / No (No hides the option on the coordinator page) |
| Notify coordinator of each sign-up | Yes / No (waitlist and WWC problems are always flagged) |
| Reminder emails | Off / Draft / Send |
| Auto-draft thank-yous | Yes / No |

## P&C branding

Everything follows the **Brand Identity Guide v1.1 (Oct 2026)**. Where this README and the guide differ, the guide wins.

| Where | What's applied |
|---|---|
| **Emails** (confirmations and reminders) | The full-colour logo on white, a Wembley Cyan rule, a small navy caps label, and the event name as a Nunito Deep Navy heading. Body text is Lato in Near-Black. Shifts sit on a Panel Tint card with Wembley Navy date tiles. The Deep Navy footer carries hello@wembleypc.org.au, Facebook and "Join the P&C for $1 via Qkr!". A plain-text version is always included. |
| **Sign-up forms** | Each form copies the branded master form (below), and the description ends with the standard footer. |
| **The Sheet** | Navy header rows in Nunito, Lato throughout, Panel Tint row banding, brand tab colours, and a styled Stats tab. |
| **Dialogs** | Nunito labels, Lato text, navy rounded buttons, Pale Blue inputs and a cyan focus ring. There's never white text on cyan. |
| **Wording** | Follows the voice guide: warm and plain, at most one exclamation mark per message, no guilt-tripping. ("Even one shift makes a difference" rather than "we desperately need you".) |

**Thank-yous are deliberately plain.** They have no logo, design or footer, so they read like a note from the coordinator:

> Hi Ann,
>
> Thank you for helping out at Disco Fever. We really couldn't do it without people like you, and it made a real difference.
>
> Thanks again,
> Sam

They're signed with the event's *Coordinator* name (or *Sender name* if no coordinator is set). You can change the wording under *Thank-you body* in Settings. To use the branded design instead, set *Thank-you style* to Branded.

**Logo.** The *Logo file* setting points to `Wembley P&C Logo.png` in the Brand Assets shared drive. Emails attach it from there, so whoever runs Setup needs access to that file. If it can't be found, the email header falls back to "Wembley PS P&C" in Nunito navy.

**Branded master form (one-off, about 5 minutes).** Google doesn't let scripts set a form's theme, so make one branded form and every new sign-up form will copy it:
1. In Google Forms, create a blank form called *P&C sign-up – master (don't delete)*.
2. Click the palette icon (**Customise theme**):
   - **Header:** upload a 1600 × 400 px banner. Make it in Canva with the P&C brand kit: an off-white background, the full-colour logo top left, a Nunito navy title such as "Volunteer sign-up", and a cyan rule or arc accent.
   - **Colour:** custom **#2E5AAC** (Wembley Navy). Choose the lightest background option.
   - **Text style:** choose **Lato** or **Nunito** if they're in the font list. Avoid Roboto and Arial.
3. Leave the form with no questions. Copy its link from the address bar into **Settings › Form template**.

Forms created before you set the template keep Google's default look. To update one, either recreate the event, or apply the same theme to it by hand (palette icon).

**Not covered yet.** The Hungry Lion canteen has its own orange-and-cream sub-brand. Canteen emails and forms currently use the main P&C look.

## Security and privacy

Who can see volunteers' contact details:

| Who | Sees |
|---|---|
| The Secretary and anyone the Sheet is shared with | Everything, in the Sheet. Keep it shared with no one, or only the executive. |
| A coordinator, with their own link | Names, emails and phone numbers for **their own events only**, and for no longer than *Hide contact details after (days)* (default 30) after each event. |
| A volunteer, with the link in their email | Their own name and spots. Never anyone else's. |
| Anyone with a sign-up form link | The slots and how many spots are left. Never anyone's answers. |

How that's enforced:
- **Every coordinator call checks the key**, and only for that coordinator's events. Volunteer calls check their own token. Keys and tokens are long random codes, and setting *Active = No* switches a coordinator's link off at once.
- **Spreadsheet-only functions refuse to run from a web page.** The daily job only runs once a day unless you start it from the menu, so it can't be used to send repeated emails.
- **Forms** never show other people's answers. Only the owner can edit them, and only the published responder permission is left open.
- **Anything typed in** is shortened to a sensible length, and text starting with `= + - @` is stored as plain text, not a formula. Names and other text are always shown as plain text on the pages.
- **Group emails** use BCC. Every form shows the *Privacy note* from Settings.
- **The code holds no passwords, keys or volunteer data**, so it's fine for it to sit in a public GitHub repository. Keys live only in the Sheet.

Worth doing yourself: keep **2-step verification** on secretary@ (the roster runs as that account), and review the Coordinators tab each year.

## Good to know

- **Sign-up forms are open to anyone with the link. No Google account needed.** Whenever a form is created or updated, and on every Setup / repair and Refresh, the roster publishes the form and sets its responders to *Anyone with the link* (a Drive permission: anyone · reader · published). It also switches off the older sign-in setting, Google's own email collection and the one-response limit. This needs the **Drive API** service, which `appsscript.json` switches on. Paste in the latest copy of that file when you update.
  - If Setup / repair or Refresh says *"Sign-up forms are limited to P&C accounts. Allow forms to be shared outside the organisation in the Google Admin console."*, the wembleypc.org.au admin needs to allow it (Admin console › Apps › Google Workspace › Drive and Docs › Sharing settings, and Google Forms settings).
  - To check, open a form link in a private or incognito window. It should open without asking you to sign in.
- **Only the owner can edit a sign-up form.** Responses include volunteers' contact details, so the same steps remove any *anyone* or *domain* permission that can edit the form, and keep the view-only *anyone* permission that lets parents respond. People added to a form by name aren't touched. For the most exact clean-up, switch on the Drive API in Apps Script (**Services › + › Drive API › Add**). Without it, the form's link sharing is changed from *can edit* to *can view*.

- **Privacy:** the sheet holds families' contact details. Share it only with committee members who need it, and don't make it public.
- **Don't rename** the tabs, the column headings, or the questions on generated forms. The script finds things by name. Adding your own extra columns to the right is fine.
- Each form saves raw responses to a hidden tab called *Responses EV-xxx*. Leave these in place. The tidy copy is on Sign-ups.
- Hours count once a shift's date has passed, unless *Attended = No*.
- Google's daily email limits are 100 for a free Gmail account and 1,500 for Google Workspace. That's plenty for a P&C, but it's another reason to run this from a Workspace account.
- If something goes wrong, open **Extensions › Apps Script › Executions** to see the error.
