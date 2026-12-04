# Steward WELL — Grant Pre-Award Routing Demo

**Live demo:** https://davehawkins776.github.io/grant-routing-demo/

## Why I built this

Grant offices at colleges often run pre-award work through email and spreadsheets. Ideas arrive late, deadlines are counted by hand, and a missing signature can surface the day before a sponsor's deadline.

I manage external funding for a College of Business, and I built this demo to show how one shared system can fix that. Every proposal follows the same approval path, every deadline is counted back from the sponsor's due date, and leadership gets a warning before anything becomes urgent.

I built it in Visual Studio Code with Claude as my coding partner, applying what I learned in the Google Data Analytics Professional Certificate.

**What's next:** With support from college leadership, I'm surveying faculty and staff on where they get stuck finding and applying for grants. Their answers will shape version 2, which a pilot group of faculty will test before a college-wide rollout.

— David M. Hawkins, Manager of External Funding & Strategic Partnerships, Delaware State University College of Business

A working demo of how a grant office can run its whole pre-award process in one place:

1. **Staff submit an idea** (the intake form).
2. **Leadership approves the idea**: Supervisor / Chair, then Gate 1 (Associate Dean or Dean).
3. **The Grant Manager develops it** with the team (the development packet).
4. **Leadership gives final approval** (Gate 2).
5. **It goes to the right office to submit**: Sponsored Programs for federal and state or local funders, Advancement for corporate and foundation funders.

Every deadline is calculated back from the sponsor's due date, skipping weekends and holidays.

All people, departments and proposals are made up. The funders are real public funders, used only as examples. Nothing leaves your browser.

---

## Try it in 2 minutes

1. Open the **Grant Desk** dashboard. You're viewing as the **Grant Manager**. Note the escalation banners and the "Waiting for you" list.
2. Open **P3**. It's **red**: the Dean's IPF signature was missing at the Friday 9:00 AM cutoff. Click **"View as Dr. Renee Calloway (Dean)"** and sign it. It moves to *Ready for Sponsored Programs* on its own.
3. Open **P5** as the Dean and click **Return** without notes. You'll see *"Please leave feedback for the return."* Add a note and return it. Switch to the Grant Manager and **Resubmit**. It goes back to Gate 2, not to the start.
4. Open **P1** as the Grant Manager and change the travel budget. Gate 2 approval resets and the Dean's IPF is cleared.
5. In **Settings**, change a lead time. Every proposal's milestone dates recalculate.
6. **Reset demo** puts everything back.

**The demo date.** The demo runs on a pretend "today": the second Thursday of the coming January (for example, Thu, Jan 14, 2027). It's shown in the top bar. Every sample date is counted from it, so the sample tells the same story whenever you open it, clear of the Thanksgiving and winter-break weeks. The day is pretend but the time of day is real, and anything you do in the demo is stamped with the demo date. The demo date is saved with the demo; **Reset demo** picks it again, so it rolls forward each year and never goes stale.

---

## The files

| File | What it does |
|---|---|
| `index.html` | The page itself: top bar with **View as**, the menu, **Reset demo**, and an empty area where each screen is drawn. |
| `styles.css` | Colors, spacing, badges and flags, and the phone layout. Colors are defined once at the top. |
| `dates.js` | Date math only: the demo date, working days, holidays, the three counting rules ("X weeks out", "X business days out", "Friday X weeks out"), and the list of milestone dates for a proposal. |
| `workflow.js` | The rules only: where a new intake goes, who can act, what Approve / Return / Decline / Resubmit do, skip rules, routing, the budget reset, flags and escalation banners. |
| `data.js` | Starting data: default Settings (people, step names, holidays, every lead time), the funder list, and 13 sample proposals, one in every status. |
| `app.js` | Draws each screen, handles clicks and forms, and saves to the browser. |
| `checks.html` | A self-test page. Open it to run every "Done" check from the build request (plus three extras) and see pass or fail. |

**Design rule:** proposals never store milestone dates. They store the sponsor deadline and the intake answers, and dates are recalculated from Settings every time a screen is drawn. That's why a Settings change updates every proposal at once.

---

## Customizing for your office

Everything below is on the **Settings** screen. No code needed.

- **Office and role names**: e.g., rename "Sponsored Programs Office" to "Office of Research Administration."
- **Step names**: rename any status.
- **People**: add your own people and give each a role. Several people can share a role (for example, one chair per department).
- **Holidays**: Thanksgiving week, winter break and spring break are filled in. Change the dates or add your own.
- **Lead times**: every value from Section 8 of the build request.

The special-case rules (no self-approval, Dean-initiated skips, the budget reset, and so on) are fixed.

To change the *starting* data that **Reset demo** restores, edit `data.js`.

---

## Publishing on GitHub Pages

1. Create a new repository on GitHub (for example, `grant-routing-demo`).
2. Upload these files to it: `index.html`, `styles.css`, `dates.js`, `workflow.js`, `data.js`, `app.js`, `checks.html`, `README.md`.
3. In the repository, go to **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and click **Save**.
5. After a minute or two, the site appears at `https://<your-username>.github.io/grant-routing-demo/`.

There's no build step and no server. You can also open `index.html` straight from your computer.

---

## Decisions made with the office

These came from questions answered before the build:

- "Intake submitted" is recorded in the approval history; the item moves straight on to go / no-go or the Supervisor step.
- The Return and Decline error both read *"Please leave feedback for the return."*
- **IPF signatures:** the Dean signs the Chair line when the Chair is the PI or proposer, and the Dean still signs the Dean line when the Dean is the PI.
- The "Sign IPF" buttons appear from *In development* onward.
- "Draft to the Dean" is a target date; the Grant Manager can open Gate 2 early.
- Dean- or Associate Dean-initiated proposals skip the late-intake go / no-go.
- If the Associate Dean is the PI, the Dean gets the go / no-go decision and the 1-business-day escalation banner.
- Default spring break is Monday–Friday of the second full week of March.
- The demo runs on a pretend January date (the second Thursday of the coming January) instead of the real date, so the sample avoids holiday weeks and the red flag and escalation banners always show.
- The state funder is a generic "State Department of Education."

## Not in this version

Post-award tracking, real logins or email, file uploads, the one-award-per-EIN-per-cycle check, and connecting to Microsoft 365.

## Ideas for later

**File uploads and intake autofill** (discussed, then set aside on Dec 1, 2026):

- **Upload files to the development packet.** An "Upload files" button next to Attachments, with Download and Remove buttons and change-log entries. Only the proposer and the Grant Manager could upload.
- **Fill the intake form from a drafted proposal.** Upload a draft and the form fills in the opportunity name, funder, sponsor deadline, estimated amount, guidelines link, project idea, program served, match and limited submission. It would fill only empty fields, highlight each one for review, never submit on its own, and attach the draft to the new proposal.

Things to settle before building:

- **Scope.** This reverses "file names are enough" (Section 9) and "no file uploads" (Section 12).
- **Storage.** With no server, files can only be stored in the visitor's own browser. Reset demo would delete them, and nobody on another computer would see them.
- **PDFs.** Word and plain-text drafts can be read with what browsers already have. PDFs need the free pdf.js library, and scanned pages can't be read at all.
- **Accuracy.** Autofill works by spotting labels and patterns ("Deadline:", dollar amounts, funder names). It works well on drafts with a cover page or labeled fields, less well on free-flowing narrative. Smarter reading would need a server and an AI service.
- **Templates.** A downloadable Word intake template could make autofill reliable.
