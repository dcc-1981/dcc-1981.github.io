# P&C Group Cards (Google Sheet + Apps Script)

Digital group cards for Wembley PS P&C. Families add a message to a card from a link (no log-in, no email address). The P&C reviews the messages and finalises the card, and the teacher gets their own link to a finished card they can keep, print or save as a PDF.

The first use is the end-of-year teacher thank-you: one card per class. The same app also handles farewells, World Teachers' Day, volunteer and sponsor thank-yous, and anything else added on the **Occasions** tab. A new school year needs no code changes.

| Who | What they use | Log-in? |
|---|---|---|
| **Families** | The class's *family link*: write a message, choose a note colour, preview, send | No |
| **Teacher / recipient** | Their *teacher link*: the finished card, with Print / Save PDF | No |
| **P&C administrators** | The *admin dashboard*: create cards, share links, moderate, finalise, archive | Yes: a wembleypc.org.au Google account on the Administrators list |

Every page uses the look of the P&C information flyers (*PC Flyer 2027 K-6*): the logo header, pale-blue rounded panels with coloured pill labels, the yellow "Questions?" box and the corner circles. The default card design, **P&C Bright**, is that flyer style as a greeting card; four themed designs (Botanical, Celebration, Contemporary, Classic) are there too.

It's a standalone app: its own Sheet and its own Apps Script project, separate from the volunteer roster but built the same way (same brand colours and fonts, same Setup / repair pattern, same "paste the files, deploy, done" updates). It uses nothing beyond the P&C's Google Workspace: no subscriptions and no per-card cost.

**Guides:** [Administrator guide](docs/ADMIN_GUIDE.md) · [Technical notes and handover](docs/TECHNICAL.md) · [Testing report](docs/TESTING.md)

**Printable guides** (P&C Drive, next to the volunteer roster's guides; sources in [`docs/guides`](docs/guides), rebuilt with `node docs/guides/build-guides.js`): [Setup Guide](https://drive.google.com/file/d/14lg8n-nnFKhiJ3x00lIf10KqJilPBSOw/view) · [Administrator Guide](https://drive.google.com/file/d/1APCuD4OH91HQzpzwCPRa2oYA6I4hcALI/view)

---

## The files

Eleven files go into the Apps Script project. Each link opens plain text, ready to copy.

| File | What it is |
|---|---|
| [`Config.gs`](https://raw.githubusercontent.com/dcc-1981/dcc-1981.github.io/claude/wembley-group-cards-otrs01/pc-cards/Config.gs) | Settings, designs, default wording |
| [`Data.gs`](https://raw.githubusercontent.com/dcc-1981/dcc-1981.github.io/claude/wembley-group-cards-otrs01/pc-cards/Data.gs) | Reading and writing the Sheet |
| [`Cards.gs`](https://raw.githubusercontent.com/dcc-1981/dcc-1981.github.io/claude/wembley-group-cards-otrs01/pc-cards/Cards.gs) | The rules: lifecycle, messages, moderation, classes |
| [`Web.gs`](https://raw.githubusercontent.com/dcc-1981/dcc-1981.github.io/claude/wembley-group-cards-otrs01/pc-cards/Web.gs) | The web pages and dashboard functions |
| [`Setup.gs`](https://raw.githubusercontent.com/dcc-1981/dcc-1981.github.io/claude/wembley-group-cards-otrs01/pc-cards/Setup.gs) | The Sheet menu, Setup / repair, daily tidy-up, demo data |
| [`Contribute.html`](https://raw.githubusercontent.com/dcc-1981/dcc-1981.github.io/claude/wembley-group-cards-otrs01/pc-cards/Contribute.html) | Family page |
| [`Card.html`](https://raw.githubusercontent.com/dcc-1981/dcc-1981.github.io/claude/wembley-group-cards-otrs01/pc-cards/Card.html) | Finished card (teacher page) |
| [`Admin.html`](https://raw.githubusercontent.com/dcc-1981/dcc-1981.github.io/claude/wembley-group-cards-otrs01/pc-cards/Admin.html) | Admin dashboard |
| [`Designs.html`](https://raw.githubusercontent.com/dcc-1981/dcc-1981.github.io/claude/wembley-group-cards-otrs01/pc-cards/Designs.html) | The five card designs |
| [`Common.html`](https://raw.githubusercontent.com/dcc-1981/dcc-1981.github.io/claude/wembley-group-cards-otrs01/pc-cards/Common.html) | Shared P&C styles (the information-flyer look) |
| [`appsscript.json`](https://raw.githubusercontent.com/dcc-1981/dcc-1981.github.io/claude/wembley-group-cards-otrs01/pc-cards/appsscript.json) | Perth time zone |

> These links point at the development branch `claude/wembley-group-cards-otrs01`. Once it's merged, swap that part of each link for `main`.

---

## One-time setup (about 30 minutes)

Use a computer with Chrome, signed in as **secretary@wembleypc.org.au** (the app and its data should belong to the role account, not a person).

**1. Create the Sheet.** Go to `sheets.new`. Name it **WPS-PC Group Cards**. Open **File › Settings**, set *Time zone* to **(GMT+08:00) Perth**, and save. Keep the Sheet private (Share › General access: *Restricted*).

**2. Open the script editor.** In the Sheet: **Extensions › Apps Script**. Rename the project **P&C Group Cards**.

**3. Paste the code.** The copy-and-paste move: on the file's link press Ctrl+A, Ctrl+C; in Apps Script click in the file, Ctrl+A, Ctrl+V, then Ctrl+S. On a Mac use Cmd.
- `Code.gs` is already there: rename it **Config** (three dots › Rename) and paste in `Config.gs`.
- Click **+ › Script** four times to add **Data**, **Cards**, **Web** and **Setup** (no `.gs`), pasting each file in.
- Click **+ › HTML** five times to add **Contribute**, **Card**, **Admin**, **Designs** and **Common** (no `.html`), pasting each file in.
- **Project Settings** (cog) › tick *Show "appsscript.json" manifest file*, go back to the editor and paste over `appsscript.json`.
- Save. File names must match exactly; the pages find each other by name.

**4. Switch it on.** Reload the Sheet. A **P&C Cards** menu appears after a few seconds. Click **P&C Cards › Setup / repair** and allow the Google permission screens (*Advanced › Go to P&C Group Cards › Allow*; Google shows "unverified" for any script it hasn't reviewed, including your own). The tabs **Cards, Messages, Classes, Occasions, Settings, Activity log** appear. Setup adds you to *Administrators* and switches on the 6am daily tidy-up.

**5. Check Settings.** On the **Settings** tab, add the other administrators' wembleypc.org.au addresses to *Administrators* (comma-separated). Read through the other settings; the defaults are sensible.

**6. Deploy the PUBLIC page (families and teachers).** In Apps Script: **Deploy › New deployment › Select type (cog) › Web app**.
- Description: `Public`. *Execute as*: **Me**. *Who has access*: **Anyone**.
- Deploy, authorise if asked, and copy the **Web app URL** (ends in `/exec`) into **Settings › Family & teacher page address**.
- *Why "Anyone"?* So families and teachers can open their links without logging in. Each link carries a 256-bit secret, and the page only ever shows the one card that link belongs to. If *Anyone* isn't offered, the Workspace admin has blocked it; the volunteer roster needed the same setting.

**7. Deploy the ADMIN dashboard.** **Deploy › New deployment › Web app** again.
- Description: `Admin`. *Execute as*: **Me**. *Who has access*: **Anyone within wembleypc.org.au**.
- Copy its URL into **Settings › Admin dashboard address**. Bookmark it. Google makes everyone sign in with a wembleypc.org.au account first, and the app then checks the address against *Administrators* on every action.

**8. Check and try it.** Run **P&C Cards › Check setup**: it should say everything looks right. Then **P&C Cards › Load demonstration data**, open the admin dashboard, tick **Show demo cards** and try every screen: copy a family link and open it in a private window on your phone, add a message, review it, finalise, and open the teacher link. When you're done, **P&C Cards › Remove demonstration data**.

You're ready. The [Administrator guide](docs/ADMIN_GUIDE.md) covers the yearly routine.

---

## Installing an update

Updates never touch cards or messages.

1. Paste the changed files in, exactly as in step 3 (copy each file over the one of the same name).
2. **Deploy › Manage deployments**. For **each** of the two deployments (Public and Admin): click it, the pencil, set *Version* to **New version**, **Deploy**. The addresses stay the same, so every link already shared keeps working.
3. Reload the Sheet and run **P&C Cards › Setup / repair**. It adds any new columns or settings, keeps every value you've changed, and records the new version (shown on the dashboard).

## If something goes wrong

| What you notice | What to do |
|---|---|
| No **P&C Cards** menu | Reload the Sheet, wait 10 seconds. In Apps Script, check every file saved without a red error. |
| Dashboard says *You need to be signed in as a P&C administrator* | You're signed in with another account (try a private window), or your address isn't on **Settings › Administrators**. Only wembleypc.org.au accounts can be identified. |
| Families are asked to sign in | The PUBLIC deployment isn't set to *Anyone*, or **Settings › Family & teacher page address** has the ADMIN address. Fix it and test the link in a private window. |
| A family link says *Link not found* | The link was cut short when pasted, or it was replaced on the dashboard. Copy it again from the dashboard. |
| Cards don't close at their deadline | Families already can't add messages after the deadline; the status just updates at 6am. In Apps Script, **Triggers** should show one `dailyCardsJob`. If not, run Setup / repair. |
| An error message | In Apps Script, **Executions** (list icon): open the red entry and screenshot it. The **Activity log** tab also records errors. |

**Handover, backup and rebuilding** are in [Technical notes](docs/TECHNICAL.md#handover).
