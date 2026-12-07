# Group Cards: administrator guide

For P&C committee members who run the cards. No technical knowledge needed. Everything happens on the **admin dashboard** (its address is in the Sheet under *Settings › Admin dashboard address*; bookmark it). Sign in with your wembleypc.org.au account. If the dashboard says you aren't an administrator, ask the Secretary to add you on the Settings tab.

## Ask Claude

The quickest way to do each job. Paste the prompt into **Cowork** in the Claude desktop app (with **Claude in Chrome** on, signed in to your wembleypc.org.au account) and fill in the `[brackets]` first. Claude drafts and clicks; you decide and send. Before making cards in bulk, finalising, archiving or changing any message, it shows you what it will do and waits for your OK. It never sends anything. The printed [Administrator Guide](https://drive.google.com/file/d/1h4ml5WaSJH2jCaK531xM9oOUJ77hP7kL/view) has the same prompts.

| Runs by itself | Yours to do |
|---|---|
| Cards stop taking messages at the end of their deadline day | Choose the design and deadline |
| Messages with links, phone numbers or watch words wait for an admin | Forward family links to class reps, and teacher links to teachers |
| Double taps never add a message twice | Decide on each held message |
| Old messages are deleted on schedule | Click the Google permission screens after an update |

**Set up this year's classes** — Term 4, before making cards.

```text
Open the P&C group cards admin dashboard (its address is in the Sheet "WPS-PC Group Cards", Settings › Admin dashboard address), Classes tab, school year [2027].
If [2027] has no classes yet, use "Start a new school year" to copy them from [2026]. Then make these changes: [e.g. Room 4 teacher is now Ms Jane Doe; Room 9 is new, Year 2, Mr Sam Lee; Room 12 is no longer used].
Show me the final list of classes, year levels and teachers for [2027]. Don't create any cards.
```

**Make the end-of-year cards** — Once the class list is right. Claude checks with you before creating anything.

```text
On the P&C group cards admin dashboard (its address is in the Sheet "WPS-PC Group Cards", Settings › Admin dashboard address), Create cards tab, "A card for every class": school year [2027], occasion "End of year teacher thank you", design [P&C Bright], deadline [Friday 4 December], [add / don't add] additional recipients, open for messages straight away.
Before clicking Create cards, tell me how many cards it will make and list any class that is greyed out or has no teacher. Wait for my OK.
```

**Get the family links ready to send** — Straight after making the cards.

```text
On the P&C group cards admin dashboard (its address is in the Sheet "WPS-PC Group Cards", Settings › Admin dashboard address), Cards tab: filter to [2027] and "End of year teacher thank you", select all, then Family links › Ready-to-send messages.
Give me the messages here, one per class, so I can forward each to its class rep. Don't send anything yourself.
```

**Chase quiet classes** — Once a week while cards are open.

```text
On the P&C group cards admin dashboard (its address is in the Sheet "WPS-PC Group Cards", Settings › Admin dashboard address), list the open [2027] cards with fewer than 5 messages: class, teacher, number of messages and deadline.
For each, write a short, friendly reminder I can send to that class rep, including the class's family link. Don't send anything.
```

**Check held messages** — Whenever a card shows "to review". You decide; Claude only clicks what you choose.

```text
On the P&C group cards admin dashboard (its address is in the Sheet "WPS-PC Group Cards", Settings › Admin dashboard address), open each card with messages to review. For each held message show me the class, who it's from, the words and why it was held, and suggest Approve, Edit (with your suggested wording) or Hide.
Wait for my decision on each message before clicking anything.
```

**Finalise and get the teacher links** — After the deadline, once nothing is waiting for review.

```text
On the P&C group cards admin dashboard (its address is in the Sheet "WPS-PC Group Cards", Settings › Admin dashboard address), select the [2027] "End of year teacher thank you" cards. Tell me how many will be finalised and which still have messages to review or no messages, and wait for my OK. Then click Finalise and tell me which cards were skipped and why.
Then select the finalised cards, Teacher links › Ready-to-send messages, and give me the messages here, one per teacher. Don't send anything.
```

**A one-off card** — A farewell, the principal, a volunteer.

```text
On the P&C group cards admin dashboard (its address is in the Sheet "WPS-PC Group Cards", Settings › Admin dashboard address), Create cards › One card: occasion [Staff farewell], for [Mrs Jane Doe], from [the Wembley PS community, or a class], deadline [date], design [Classic], open straight away.
Then give me a ready-to-send message with the family link. Don't send anything.
```

**Archive last year** — Early in the new school year.

```text
On the P&C group cards admin dashboard (its address is in the Sheet "WPS-PC Group Cards", Settings › Admin dashboard address), filter to school year [2026], status "All except archived". Tell me how many cards there are and their statuses, and wait for my OK. Then select them all and Archive.
```

**Health check** — Once a term, or whenever something seems off. Secretary's job.

```text
Check the P&C group cards are healthy, using Chrome signed in as secretary@wembleypc.org.au. Don't change anything.
1. Open the Sheet "WPS-PC Group Cards", run P&C Cards › Check setup, and tell me what it says.
2. In Extensions › Apps Script › Triggers, confirm there is exactly one dailyCardsJob, run by secretary@.
3. In Executions, list any failed runs from the last 7 days with their error.
4. On the Activity log tab, list any rows with Level "Error" from the last 30 days.
5. Open one open card's family link in a private window and confirm it opens without a sign-in.
Report back as a short list.
```

**Install an update** — When you're told the code has changed. Secretary's job.

```text
Update the P&C Group Cards app (Sheet "WPS-PC Group Cards", Apps Script project "P&C Group Cards") to the latest code, using Chrome.
1. Open each file at https://raw.githubusercontent.com/dcc-1981/dcc-1981.github.io/claude/wembley-group-cards-otrs01/pc-cards/ and paste it over the file of the same name in Apps Script, then save: Config.gs, Data.gs, Cards.gs, Web.gs, Setup.gs, Contribute.html, Card.html, Admin.html, Designs.html, Common.html, appsscript.json. Copy exactly; never retype.
2. Deploy › Manage deployments: for BOTH the Public and the Admin deployment, pencil › Version: New version › Deploy. Keep the same addresses.
3. Reload the Sheet, run P&C Cards › Setup / repair, and tell me exactly what its message says.
4. Open one family link in a private window and check it opens without a sign-in.
Stop and let me click any Google permission screen. Don't send emails or change sharing.
```

**Numbers for the annual report** — Before the AGM. This one also works in an ordinary Claude chat with Google Drive connected.

```text
From the Cards and Messages tabs of the Sheet "WPS-PC Group Cards", tell me how many cards we made in [2026], how many messages families wrote, and the three classes with the most messages, as a short paragraph for the P&C annual report. Don't include any family names or message text.
```

If Claude reports a problem it can't fix, or you'd rather do it yourself, the rest of this guide covers each job by hand.

## How a card works

Every card moves through five stages. The dashboard only offers the buttons that make sense for each stage, and the app enforces the rules itself.

| Stage | What it means | Family link | Teacher link |
|---|---|---|---|
| **Draft** | Set up, not shared yet | Says "not open yet" | Not yet |
| **Open** | Families are adding messages, until the deadline | Works | Not yet |
| **Closed** | No new messages. Time to review | Says "closed" | Not yet |
| **Finalised** | Locked and ready | Says "closed" | **Works** |
| **Archived** | Kept for the record | Says "closed" | Keeps working until the retention period ends |

Need to change a finalised card? Use **Reopen for changes**. It goes back to Closed (the teacher link pauses) until you finalise again.

## The end-of-year routine

Allow about two hours across four weeks.

**1. Update the class list** (Classes tab, early Term 4)
- First time for a new year: under **Start a new school year**, copy last year's classes into this year. Then click **Edit** on each class whose teacher has changed.
- Or paste the school's class list into **Paste a class list**: one class per line, `Class, Year level, Teacher, Additional recipients`. Rows copied straight from a spreadsheet work too, heading row and all. Running it again updates classes rather than duplicating them.
- *Additional recipients* is for an education assistant or co-teacher who should share the card.

**2. Make the cards** (Create cards tab)
- Under **A card for every class**: choose the year, **End of year teacher thank you**, a design (**P&C Bright** matches our flyers; Botanical, Celebration, Contemporary and Classic are alternatives) and a deadline (a week before the last day of term works well). Tick *Add each class's additional recipients* if you want them on the class card.
- Check the class list (classes that already have a card are greyed out), then **Create cards**. Safe to click twice: it never makes duplicates.

**3. Share the family links** (Cards tab)
- Tick the cards (or the box at the top to select all), then **Family links** in the bar at the bottom.
- Choose **Ready-to-send messages** and **Copy all**. Paste each class's message to its class rep for the class WhatsApp group. Each link only works for that class's card.
- Links work for anyone who has them, so they go to class groups only, never on Facebook or the newsletter.

**4. While cards are open**
- The tiles at the top show how it's going. **Fewer than 5 messages** finds quiet classes, so you can ask that class rep for a reminder.
- Orange **to review** badges mean a message is waiting for you (see *Moderation* below).

**5. Review and finalise** (after the deadline)
- Cards close by themselves at the end of their deadline day.
- Open any card with an orange badge and deal with its held messages.
- **Preview** shows exactly what the teacher will see.
- Select the cards and click **Finalise**. Cards with messages still to review, or no messages, are skipped and listed so you can follow them up.

**6. Send the teacher links**
- Select the finalised cards › **Teacher links** › **Ready-to-send messages** › **Copy all**. Send each teacher only their own link (email from the P&C account, or ask the class rep). The teacher just opens it: no account, no password. On the card there's a **Print / Save PDF** button.

**7. Archive** (in the new year)
- Filter to last year, select all, **Archive**. Archived cards drop out of the main list. Teachers can still open their card until the retention period ends (24 months by default).

Next year: start again at step 1. Nothing else needs changing.

## Moderation

Messages normally go straight onto the card. The app holds a message back for you to read if it contains a link, an email address, a phone number, HTML, one of the **Watch words** in Settings, or is written all in capitals. To read every message before it appears, set **Settings › New messages** to *Hold for review*.

On a card's page, each message has buttons:

| Button | Does |
|---|---|
| **Approve** | Puts a held message on the card |
| **Hide** | Takes it off the card (you can show it again) |
| **Edit** | Fixes a typo or removes a surname. The original words are kept for the record |
| **Remove** | Takes it off the card. It is permanently deleted after 30 days unless you restore it |
| **Delete permanently** | Erases a removed message straight away |

Family names and messages are only ever seen by administrators and the card's recipient. Families never see each other's messages.

## Other jobs

- **One-off cards** (a farewell, the principal, a volunteer): *Create cards › One card*. The class is optional; for a whole-school card put "the Wembley PS community" or leave it blank.
- **Change wording:** on a card's page, the boxes show the standard wording in grey. Type your own to replace it. To change it for every future card, edit the **Occasions** tab in the Sheet. `{Recipient}` and `{Class}` fill themselves in.
- **New occasion:** add a row to the **Occasions** tab (copy an existing row). It appears on the dashboard straight away.
- **Change the deadline or design for many cards:** select them › **Deadline / design**.
- **A link went to the wrong people:** on the card's page, **Replace link…**. The old link stops working at once; send the new one.
- **Print several cards at once:** select them › **Preview & print**. Each card starts on a new page. Choose *Save as PDF* to keep copies.
- **Keep a copy of the messages:** *Download messages* on a card's page gives a spreadsheet file.
- **See who did what:** the **Activity** tab (and the *Activity log* tab in the Sheet).

## Good habits

- Keep the Sheet private. It holds every message. Administrators use the dashboard, not the Sheet.
- Don't rename tabs or column headings in the Sheet. The app finds things by name.
- Before big changes, use **P&C Cards › Make a backup copy** in the Sheet.
- Demo data (school year DEMO) is only for practice. **Remove demonstration data** clears it without touching real cards.
