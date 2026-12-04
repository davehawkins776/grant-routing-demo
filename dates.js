/* =====================================================================
   dates.js — DATE MATH ONLY
   ---------------------------------------------------------------------
   Everything in this file is about calendars: weekends, holidays,
   counting back from a sponsor deadline, and building the list of
   milestone due dates for one proposal.

   It knows nothing about who approves what. That lives in workflow.js.

   Dates are stored as plain text like "2026-12-04" (year-month-day).
   That format is easy to save in the browser and easy to compare.
   ===================================================================== */

/* ---------- The demo clock ----------------------------------------
   The demo runs on a pretend "today" in January (the demo date), so
   the sample proposals always tell the same story, clear of the
   Thanksgiving and winter-break holidays. The day is pretend; the
   time of day is real.

   The self-test page (checks.html) instead sets DemoClock.fixed to an
   exact date and time, so its checks give the same answer every run. */
var DemoClock = {
  fixed: null,    // exact date and time for checks.html, e.g. "2026-11-02T10:00"
  demoDay: null,  // the demo's pretend "today", e.g. "2027-01-14"
  now: function () {
    if (this.fixed) return new Date(this.fixed);
    var real = new Date();
    if (!this.demoDay) return real;
    var d = parseDay(this.demoDay);
    d.setHours(real.getHours(), real.getMinutes(), real.getSeconds(), 0);
    return d;
  }
};

// Pick the demo date: the second Thursday of the coming January.
// (A Thursday, so the Friday 9:00 AM Gate 2 deadline is "due tomorrow"
// and both escalation banners show.)
function upcomingDemoDay() {
  var real = new Date();
  var year = real.getMonth() === 0 ? real.getFullYear() : real.getFullYear() + 1;
  var d = new Date(year, 0, 1); // January 1
  var thursdays = 0;
  while (true) {
    if (d.getDay() === 4) thursdays++;
    if (thursdays === 2) break;
    d.setDate(d.getDate() + 1);
  }
  return formatDay(d);
}

/* ---------- Converting between text dates and Date objects -------- */

// "2026-12-04" -> a Date at midnight, local time
function parseDay(text) {
  var parts = text.split("-");
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}

// a Date -> "2026-12-04"
function formatDay(date) {
  var m = String(date.getMonth() + 1).padStart(2, "0");
  var d = String(date.getDate()).padStart(2, "0");
  return date.getFullYear() + "-" + m + "-" + d;
}

// Today's date as text, according to the demo clock
function todayText() {
  return formatDay(DemoClock.now());
}

// Move a text date forward (positive) or back (negative) by whole days
function addDays(text, days) {
  var date = parseDay(text);
  date.setDate(date.getDate() + days);
  return formatDay(date);
}

// A friendly date for the screen, e.g. "Fri, Dec 4, 2026"
function prettyDay(text) {
  if (!text) return "";
  return parseDay(text).toLocaleDateString("en-US", {
    weekday: "short", month: "short", day: "numeric", year: "numeric"
  });
}

/* ---------- Weekends and holidays --------------------------------- */

function isWeekend(text) {
  var day = parseDay(text).getDay(); // 0 = Sunday, 6 = Saturday
  return day === 0 || day === 6;
}

// Holidays are a list of { name, start, end } date ranges from Settings.
// Returns the holiday's name if the date falls inside one, otherwise "".
function holidayName(text, holidays) {
  for (var i = 0; i < holidays.length; i++) {
    var h = holidays[i];
    if (text >= h.start && text <= h.end) return h.name;
  }
  return "";
}

// A working day is a weekday that isn't a holiday.
function isWorkingDay(text, holidays) {
  return !isWeekend(text) && !holidayName(text, holidays);
}

// If the date is a weekend or holiday, step back until it's a working day.
function workingDayOnOrBefore(text, holidays) {
  var d = text;
  while (!isWorkingDay(d, holidays)) d = addDays(d, -1);
  return d;
}

// Same idea, but stepping forward (used for sample deadlines).
function workingDayOnOrAfter(text, holidays) {
  var d = text;
  while (!isWorkingDay(d, holidays)) d = addDays(d, 1);
  return d;
}

/* ---------- The three counting rules (Section 8) ------------------ */

// Rule 1: "X weeks out" — count calendar weeks back from the deadline,
// then move to the previous working day if it lands on a weekend/holiday.
function weeksOut(deadline, weeks, holidays) {
  return workingDayOnOrBefore(addDays(deadline, -7 * weeks), holidays);
}

// Rule 2: "X business days out" — step back one day at a time and only
// count the days that are working days.
function businessDaysOut(deadline, count, holidays) {
  var d = deadline;
  var counted = 0;
  while (counted < count) {
    d = addDays(d, -1);
    if (isWorkingDay(d, holidays)) counted++;
  }
  return d;
}

// Rule 3: "Friday X weeks out" — the Friday on or before
// (deadline minus 7 days per week). If that Friday is a holiday it moves
// to the previous working day, like every other milestone.
function fridayOut(deadline, weeks, holidays) {
  var d = addDays(deadline, -7 * weeks);
  while (parseDay(d).getDay() !== 5) d = addDays(d, -1); // 5 = Friday
  return workingDayOnOrBefore(d, holidays);
}

// How many working days from "from" up to "to" (0 if "to" is not later)
function workingDaysBetween(from, to, holidays) {
  var count = 0;
  var d = from;
  while (d < to) {
    d = addDays(d, 1);
    if (isWorkingDay(d, holidays)) count++;
  }
  return count;
}

/* ---------- Default holiday calendar ------------------------------ */

// Thanksgiving is the 4th Thursday of November. The holiday is the
// Monday–Friday of that week.
function thanksgivingWeek(year) {
  var d = new Date(year, 10, 1); // November 1 (months start at 0)
  var thursdays = 0;
  while (true) {
    if (d.getDay() === 4) thursdays++;
    if (thursdays === 4) break;
    d.setDate(d.getDate() + 1);
  }
  var thursday = formatDay(d);
  return { name: "Thanksgiving week", start: addDays(thursday, -3), end: addDays(thursday, 1) };
}

// Spring break default: Monday–Friday of the second full week of March.
// (A "full week" starts on a Monday that falls in March.)
function springBreak(year) {
  var d = new Date(year, 2, 1); // March 1
  while (d.getDay() !== 1) d.setDate(d.getDate() + 1); // first Monday in March
  var monday = formatDay(d);
  var secondMonday = addDays(monday, 7);
  return { name: "Spring break", start: secondMonday, end: addDays(secondMonday, 4) };
}

// Build the default holiday list for last year, this year and next year,
// so every sample date in the demo is covered.
function defaultHolidays(today) {
  var year = parseDay(today).getFullYear();
  var list = [];
  for (var y = year - 1; y <= year + 1; y++) {
    list.push(springBreak(y));
    list.push(thanksgivingWeek(y));
    list.push({ name: "Winter break", start: y + "-12-24", end: (y + 1) + "-01-01" });
  }
  // Give each one a simple id so Settings can edit or remove it.
  list.forEach(function (h, i) { h.id = "h" + (i + 1); });
  return list;
}

// Explains why a date moved earlier, e.g. "Moved earlier: Dec 30 falls in Winter break".
// "raw" is the date before moving; "due" is the final date.
function movedNote(raw, due, holidays) {
  if (raw === due) return "";
  var why = holidayName(raw, holidays) || "a weekend";
  return "Moved earlier: " + prettyDay(raw) + " falls in " + why;
}

// Same as weeksOut, but also returns the "moved" explanation.
function weeksOutWithNote(deadline, weeks, holidays) {
  var raw = addDays(deadline, -7 * weeks);
  var due = workingDayOnOrBefore(raw, holidays);
  return { due: due, moved: movedNote(raw, due, holidays) };
}

/* ---------- Milestone list for one proposal ------------------------
   Returns the DATES only. Whether each milestone is done is decided in
   workflow.js, because "done" depends on approvals and checklists.

   Each milestone: { key, label, due, time, note, moved }
     time  = only used for the Friday 9:00 AM items
     note  = why the lead time is longer (if it is)
     moved = why the date moved earlier (weekend or holiday), if it did
   Nothing here is saved — it is recalculated from Settings every time,
   which is why changing a lead time updates every proposal at once. */
function milestoneDates(lane, intake, settings) {
  var L = settings.leadTimes;
  var H = settings.holidays;
  var deadline = intake.sponsorDeadline;
  var list = [];

  // Helper: add a milestone that is "X weeks out"
  function addWeeks(key, label, weeks, note) {
    var r = weeksOutWithNote(deadline, weeks, H);
    list.push({ key: key, label: label, due: r.due, moved: r.moved, note: note || "" });
  }
  // Helper: add a milestone that is "X business days out"
  function addBusinessDays(key, label, days) {
    list.push({ key: key, label: label, due: businessDaysOut(deadline, days, H),
                note: "Counts business days only (weekends and holidays skipped)" });
  }

  if (lane === "spo") {
    var s = L.spo;
    var spoTriggered = intake.match === "Yes" || intake.match === "Unsure" || intake.limitedSubmission;
    addWeeks("intake", "Intake on time", spoTriggered ? s.intakeWeeksTriggered : s.intakeWeeks,
      spoTriggered ? "Longer lead time: match or limited submission" : "");

    if (intake.match === "Yes" || intake.match === "Unsure") {
      addWeeks("matchChair", "Match request: Chair signature", s.matchRequestWeeks);
      addWeeks("matchDean", "Match request: Dean signature", s.matchRequestWeeks);
      addWeeks("matchAVP", "Match request: AVP for Research signature", s.matchRequestWeeks);
      addWeeks("matchProvost", "Match request: Provost signature", s.matchRequestWeeks);
    }
    addWeeks("draftToDean", "Draft to the Dean (Gate 2 opens)", s.draftToDeanWeeks);
    addWeeks("agencyAnnouncement", "Agency announcement to Sponsored Programs", s.agencyAnnouncementWeeks);
    addBusinessDays("responseForm", "Faculty Proposal Submission Response Form", s.responseFormBusinessDays);

    // The four budget-package items share the "Friday 9:00 AM" date.
    var rawFriday = addDays(deadline, -7 * s.budgetPackageFridayWeeks);
    while (parseDay(rawFriday).getDay() !== 5) rawFriday = addDays(rawFriday, -1);
    var friday = fridayOut(deadline, s.budgetPackageFridayWeeks, H);
    var fridayMoved = movedNote(rawFriday, friday, H);
    [["gate2", "Gate 2 approval"],
     ["budgetJustification", "Budget package: budget justification"],
     ["ipfChair", "Budget package: IPF signed (Chair line)"],
     ["ipfDean", "Budget package: IPF signed (Dean line)"]].forEach(function (item) {
      list.push({ key: item[0], label: item[1], due: friday, time: "9:00 AM", moved: fridayMoved, note: "" });
    });
    addBusinessDays("finalToSPO", "Final proposal to Sponsored Programs", s.finalToSPOBusinessDays);
  } else {
    var a = L.adv;
    var advTriggered = intake.newFunder || intake.portalRegistration || intake.eligibilityQuestion;
    addWeeks("intake", "Intake on time", advTriggered ? a.intakeWeeksTriggered : a.intakeWeeks,
      advTriggered ? "Longer lead time: new funder, portal registration or eligibility question" : "");
    addWeeks("draftToDean", "Draft to the Dean (Gate 2 opens)", a.draftToDeanWeeks);
    addWeeks("gate2", "Gate 2 approval", a.gate2Weeks);
    addWeeks("finalToAdv", intake.advancementOnlyInfo ? "Final to Advancement" : "Notify Advancement", a.finalToAdvWeeks);
  }

  list.push({ key: "sponsorDeadline", label: "Sponsor deadline (submitted)", due: deadline, note: "" });
  return list;
}
