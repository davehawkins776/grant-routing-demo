/* =====================================================================
   data.js — STARTING DATA
   ---------------------------------------------------------------------
   • defaultSettings(): office names, people, step names, holidays and
     every lead-time value. Offices change these on the Settings screen.
   • sampleFunders(): real public funders, with their type.
   • sampleProposals(): 13 made-up proposals, one in every status.

   All people, departments and the college are made up.
   Sample dates are written as "X days from today", where "today" is
   the demo date: a pretend day in January (see dates.js). The demo
   date rolls forward each year, so the demo never goes stale.
   "Reset demo" rebuilds everything from this file.
   ===================================================================== */

function defaultSettings() {
  return {
    collegeName: "College of Education (demo)",

    // Generic role labels. Offices can rename these in Settings.
    roleLabels: {
      proposer: "Proposer",
      chair: "Supervisor / Department Chair",
      assocDean: "Associate Dean",
      dean: "Dean",
      gm: "Grant Manager",
      spo: "Sponsored Programs Office",
      adv: "Advancement Office"
    },

    // Names shown for each status. Offices can rename these too.
    stepNames: {
      goNoGo: "Go / no-go",
      supervisor: "Supervisor / Chair review",
      gate1: "Gate 1: idea approval",
      development: "In development",
      gate2: "Gate 2: final review",
      approved: "Approved for submission",
      readySPO: "Ready for Sponsored Programs",
      withAdv: "With Advancement",
      gmSubmitting: "Grant Manager submitting",
      submitted: "Submitted",
      notPursued: "Not pursued",
      declined: "Declined"
    },

    // Made-up people. "title" fills the "role" field on the intake form.
    people: [
      { id: "dean1", name: "Dr. Renee Calloway", role: "dean", title: "Dean", department: "Dean's Office" },
      { id: "ad1", name: "Dr. Marcus Webb", role: "assocDean", title: "Associate Dean for Research", department: "Dean's Office" },
      { id: "chair1", name: "Dr. Priya Natarajan", role: "chair", title: "Department Chair", department: "Teacher Education" },
      { id: "chair2", name: "Dr. Tomás Rivera", role: "chair", title: "Department Chair", department: "Counseling and Human Services" },
      { id: "chair3", name: "Dr. Helen Osei", role: "chair", title: "Department Chair", department: "Literacy and STEM Education" },
      { id: "gm1", name: "David Hawkins", role: "gm", title: "Grant Manager", department: "Dean's Office" },
      { id: "spo1", name: "Sam Whitfield", role: "spo", title: "Grants Officer", department: "Sponsored Programs" },
      { id: "adv1", name: "Lena Brooks", role: "adv", title: "Director of Foundation Relations", department: "Advancement" },
      { id: "fac1", name: "Dr. Dana Kim", role: "proposer", title: "Associate Professor", department: "Teacher Education" },
      { id: "fac2", name: "Dr. Chris Patel", role: "proposer", title: "Assistant Professor", department: "Counseling and Human Services" },
      { id: "fac3", name: "Dr. Jamie Ortiz", role: "proposer", title: "Professor", department: "Literacy and STEM Education" },
      { id: "fac4", name: "Dr. Ravi Shah", role: "proposer", title: "Associate Professor", department: "Teacher Education" },
      { id: "staff1", name: "Alex Moreno", role: "proposer", title: "Director, Community Partnerships (reports to the Dean)", department: "Dean's Office" },
      { id: "staff2", name: "Morgan Lee", role: "proposer", title: "Director, Student Success Center (reports to the Associate Dean)", department: "Student Success Center" }
    ],

    holidays: defaultHolidays(todayText()),

    // Every lead-time value from Section 8. All editable in Settings.
    leadTimes: {
      spo: {
        intakeWeeks: 6,
        intakeWeeksTriggered: 8,       // match Yes/Unsure, or limited submission
        matchRequestWeeks: 4,
        draftToDeanWeeks: 2,
        agencyAnnouncementWeeks: 2,
        responseFormBusinessDays: 10,
        budgetPackageFridayWeeks: 1,   // "Friday 9:00 AM, 1 week out"
        finalToSPOBusinessDays: 3
      },
      adv: {
        intakeWeeks: 6,
        intakeWeeksTriggered: 8,       // new funder, portal registration, eligibility question
        draftToDeanWeeks: 3,
        gate2Weeks: 2,
        finalToAdvWeeks: 2
      },
      escalation: { gmBusinessDays: 3, adBusinessDays: 1 },
      atRiskBusinessDays: 3
    }
  };
}

function sampleFunders() {
  return [
    { id: "f1", name: "National Science Foundation (NSF)", type: "Federal" },
    { id: "f2", name: "U.S. Department of Education", type: "Federal" },
    { id: "f3", name: "U.S. Economic Development Administration (EDA)", type: "Federal" },
    { id: "f4", name: "State Department of Education", type: "State or local" },
    { id: "f5", name: "Wells Fargo Foundation", type: "Corporate" },
    { id: "f6", name: "Truist Foundation", type: "Corporate" },
    { id: "f7", name: "W.K. Kellogg Foundation", type: "Foundation" }
  ];
}

/* ---------- Sample proposals --------------------------------------- */

function sampleProposals(settings, funders) {
  var T = todayText();
  var H = settings.holidays;

  // A sponsor deadline "n days from today", moved forward to a weekday.
  function deadlineIn(n) { return workingDayOnOrAfter(addDays(T, n), H); }
  // A date "n days ago"
  function daysAgo(n) { return addDays(T, -n); }
  // A log time stamp "n days ago" at a given hour
  function at(n, hour) { return daysAgo(n) + "T" + (hour || "10:00"); }

  function funder(id) {
    return funders.filter(function (f) { return f.id === id; })[0];
  }
  function person(id) { return findPerson(settings, id); }

  // Fill in every intake field, so each sample only lists what's special.
  function intake(fields) {
    var proposer = person(fields.proposerId);
    var pi = person(fields.piId);
    var f = funder(fields.funderId);
    var base = {
      proposerId: "", proposerRole: proposer ? proposer.title : "", department: proposer ? proposer.department : "",
      supervisorId: "", piId: "", piName: pi ? pi.name : "",
      opportunity: "", funderId: "", funderName: f.name, funderType: f.type,
      guidelinesLink: "https://www.example.org/guidelines", sponsorDeadline: "",
      amount: 0, idea: "", program: "",
      match: "No", limitedSubmission: false, newFunder: false, portalRegistration: false,
      eligibilityQuestion: false, advancementOnlyInfo: false,
      corpMatch: false, advLetters: false, multiFunder: false,
      leaderInitiated: "", meetingTimes: "Tue or Thu afternoons"
    };
    for (var k in fields) base[k] = fields[k];
    return base;
  }

  // A filled-in development packet.
  function packet(piName, team, b, rate, extra) {
    var p = {
      team: [{ name: piName, role: "PI" }].concat(team),
      budget: b, indirectRate: rate,
      matchSource: "", matchAmount: 0,
      disbursementPlan: "Quarterly draws against approved budget categories.",
      narrative: "The project addresses a documented local need and builds on two years of pilot work.",
      dataNeeds: "Regional shortage data and partner district surveys.",
      dataBaseline: "Fall 2025 baseline collected with partner schools.",
      dataMetrics: "Participants served, completion rate, and 1-year retention.",
      timeline: "Year 1: launch and recruit. Year 2: full cohort. Year 3: evaluate and sustain.",
      attachments: ["Narrative_draft.docx", "Budget.xlsx"]
    };
    for (var k in (extra || {})) p[k] = extra[k];
    return p;
  }

  // The common shape of a proposal.
  function proposal(id, intakeFields, state) {
    var p = {
      id: id, intake: intake(intakeFields), intakeDate: T, status: "",
      returned: null, supervisorSignedBy: null, reachedGate2: false, gate2Approved: false,
      ipf: { chair: null, dean: null }, checks: {},
      packet: null, log: [], notes: [], changeLog: []
    };
    for (var k in state) p[k] = state[k];
    if (!p.packet) p.packet = emptyPacket(p.intake);
    return p;
  }

  function done(by, n) { return { by: by, at: at(n) }; }
  function log(n, by, text, hour) { return { at: at(n, hour), by: by, text: text }; }
  function gate(name, by) { return gateSignText(settings, settings.stepNames[name], by); }
  var S = settings.stepNames;

  /* P4 needs its Gate 2 date to be due within 1 business day, so both
     escalation banners show. Weekends and holidays make a fixed "X days"
     unreliable, so we search for a deadline that works today. If none
     exists (e.g., during a holiday week), use the nearest one just past
     due: the banners still show, plus a late flag. */
  function escalationDeadline() {
    var adDays = settings.leadTimes.escalation.adBusinessDays;
    var weeks = settings.leadTimes.spo.budgetPackageFridayWeeks;
    for (var n = 1; n <= 30; n++) {
      var d = deadlineIn(n);
      var due = fridayOut(d, weeks, H);
      if (due >= T && T >= businessDaysOut(due, adDays, H)) return d;
    }
    return deadlineIn(5);
  }

  var list = [];

  /* P1 — Ready for Sponsored Programs. Match = Yes (8-week intake),
     match request with 4 signatures, Associate Dean signed Gate 2
     "on behalf of the Dean", Advancement side item done. */
  list.push(proposal("P1", {
    proposerId: "fac1", supervisorId: "chair1", piId: "fac1", funderId: "f1",
    opportunity: "Noyce Scholars: Rural Teacher Pathways", sponsorDeadline: deadlineIn(6), amount: 1200000,
    idea: "Scholarships and mentoring for STEM majors who commit to teaching in rural districts. Partners provide placements and a corporate match funds summer stipends.",
    program: "Secondary STEM teacher preparation", match: "Yes", corpMatch: true
  }, {
    intakeDate: daysAgo(70), status: "readySPO", supervisorSignedBy: "chair1",
    reachedGate2: true, gate2Approved: true,
    ipf: { chair: done("chair1", 9), dean: done("dean1", 8) },
    checks: { matchChair: done("gm1", 33), matchDean: done("gm1", 32), matchAVP: done("gm1", 31), matchProvost: done("gm1", 30),
      agencyAnnouncement: done("gm1", 16), responseForm: done("gm1", 15), budgetJustification: done("gm1", 9), advCorpMatch: done("adv1", 35) },
    packet: packet("Dr. Dana Kim", [{ name: "Dr. Ravi Shah", role: "Co-PI" }, { name: "David Hawkins", role: "Grant Manager" }],
      { personnel: 310000, fringe: 93000, equipment: 0, supplies: 12000, travel: 18000, participantSupport: 620000, contractual: 25000, other: 8000, indirect: 114000 }, 52,
      { matchSource: "Corporate partner (pledge letter pending Advancement agreement)", matchAmount: 60000, attachments: ["Project_Description.pdf", "Budget.xlsx", "Budget_Justification.pdf", "Match_Commitment.pdf"] }),
    log: [
      log(70, "fac1", "Intake submitted by Dr. Dana Kim."),
      log(68, "chair1", S.supervisor + ": approved by Dr. Priya Natarajan (Supervisor / Department Chair)."),
      log(65, "dean1", gate("gate1", "dean1")),
      log(35, "adv1", "Lena Brooks checked off: Advancement agrees to the corporate or foundation match."),
      log(30, "gm1", "David Hawkins checked off all four match request signatures (Chair, Dean, AVP for Research, Provost)."),
      log(16, "gm1", "Draft sent to the Dean by David Hawkins. " + S.gate2 + " is open."),
      log(10, "ad1", gate("gate2", "ad1")),
      log(9, "chair1", "IPF signed (Chair line) by Dr. Priya Natarajan (Supervisor / Department Chair)."),
      log(9, "gm1", "David Hawkins checked off: Budget justification.", "14:00"),
      log(8, "dean1", "IPF signed (Dean line) by Dr. Renee Calloway (Dean)."),
      log(8, null, "Budget package complete. Moved to " + S.readySPO + ".", "11:00")
    ]
  }));

  /* P2 — Submitted. Limited submission (8-week intake). Sponsored
     Programs returned it; the Grant Manager resubmitted and it went back
     to Sponsored Programs (not to the start), which then submitted. */
  list.push(proposal("P2", {
    proposerId: "fac2", supervisorId: "chair2", piId: "fac2", funderId: "f2",
    opportunity: "Teacher Quality Partnership: School Counselor Residency", sponsorDeadline: workingDayOnOrBefore(daysAgo(2), H), amount: 2400000,
    idea: "A paid residency that places counseling graduate students in high-need schools for a full year. The state allows one application per institution.",
    program: "School counseling graduate program", limitedSubmission: true
  }, {
    intakeDate: daysAgo(80), status: "submitted", supervisorSignedBy: "chair2", reachedGate2: true, gate2Approved: true,
    ipf: { chair: done("chair2", 14), dean: done("dean1", 13) },
    checks: { agencyAnnouncement: done("gm1", 20), responseForm: done("gm1", 18), budgetJustification: done("gm1", 14) },
    packet: packet("Dr. Chris Patel", [{ name: "Dr. Tomás Rivera", role: "Co-PI" }],
      { personnel: 640000, fringe: 190000, equipment: 0, supplies: 20000, travel: 30000, participantSupport: 1200000, contractual: 80000, other: 10000, indirect: 230000 }, 52),
    notes: [{ kind: "Return", at: at(7), by: "spo1", step: S.readySPO, text: "Missing the biosketch for the co-PI, and the current-and-pending form is out of date. Please update both." }],
    log: [
      log(80, "fac2", "Intake submitted by Dr. Chris Patel."),
      log(78, "chair2", S.supervisor + ": approved by Dr. Tomás Rivera (Supervisor / Department Chair)."),
      log(75, "dean1", gate("gate1", "dean1")),
      log(20, "gm1", "Draft sent to the Dean by David Hawkins. " + S.gate2 + " is open."),
      log(15, "dean1", gate("gate2", "dean1")),
      log(14, "chair2", "IPF signed (Chair line) by Dr. Tomás Rivera (Supervisor / Department Chair)."),
      log(13, "dean1", "IPF signed (Dean line) by Dr. Renee Calloway (Dean)."),
      log(13, null, "Budget package complete. Moved to " + S.readySPO + ".", "11:00"),
      log(7, "spo1", "Returned by Sam Whitfield (Sponsored Programs Office) at " + S.readySPO + ". Sent to the Grant Manager for updates."),
      log(6, "gm1", "Resubmitted by David Hawkins. Back to " + S.readySPO + " (Sam Whitfield, who returned it)."),
      log(3, "spo1", "Compliance and indirect costs reviewed. Submitted to the sponsor by Sam Whitfield (Sponsored Programs Office, authorized official).")
    ]
  }));

  /* P3 — Approved for submission, RED. Gate 2 approved and the Chair
     signed the IPF, but the Dean's IPF signature is still missing after
     the Friday 9:00 AM cutoff, so it can't move to Ready for SPO. */
  list.push(proposal("P3", {
    proposerId: "fac4", supervisorId: "chair1", piId: "fac4", funderId: "f3",
    opportunity: "Regional Education Workforce Hub", sponsorDeadline: deadlineIn(5), amount: 750000,
    idea: "A regional hub that trains paraprofessionals to become licensed teachers, with employer partners in three counties.",
    program: "Teacher Education: alternative licensure"
  }, {
    intakeDate: daysAgo(55), status: "approved", supervisorSignedBy: "chair1", reachedGate2: true, gate2Approved: true,
    ipf: { chair: done("chair1", 12), dean: null },
    checks: { agencyAnnouncement: done("gm1", 18), responseForm: done("gm1", 16), budgetJustification: done("gm1", 12) },
    packet: packet("Dr. Ravi Shah", [{ name: "Dr. Dana Kim", role: "Co-PI" }],
      { personnel: 260000, fringe: 78000, equipment: 40000, supplies: 15000, travel: 12000, participantSupport: 200000, contractual: 60000, other: 5000, indirect: 80000 }, 52),
    log: [
      log(55, "fac4", "Intake submitted by Dr. Ravi Shah."),
      log(53, "chair1", S.supervisor + ": approved by Dr. Priya Natarajan (Supervisor / Department Chair)."),
      log(50, "ad1", gate("gate1", "ad1")),
      log(18, "gm1", "Draft sent to the Dean by David Hawkins. " + S.gate2 + " is open."),
      log(12, "chair1", "IPF signed (Chair line) by Dr. Priya Natarajan (Supervisor / Department Chair)."),
      log(12, "gm1", "David Hawkins checked off: Budget justification.", "14:00"),
      log(11, "dean1", gate("gate2", "dean1")),
      log(11, null, "Waiting on the budget package: IPF signature (Dean line).", "11:00")
    ]
  }));

  /* P4 — Gate 2 after a BUDGET RESET, with escalation banners. The Dean
     approved, the package was complete, then the proposer raised the
     travel budget: approval reset, back to Gate 2, Dean's IPF cleared. */
  list.push(proposal("P4", {
    proposerId: "fac3", supervisorId: "chair3", piId: "fac3", funderId: "f1",
    opportunity: "STEM Literacy Through Community Labs", sponsorDeadline: escalationDeadline(), amount: 499000,
    idea: "After-school science labs run with public libraries, where pre-service teachers co-teach reading-rich STEM lessons.",
    program: "Literacy and STEM Education"
  }, {
    intakeDate: daysAgo(60), status: "gate2", supervisorSignedBy: "chair3", reachedGate2: true, gate2Approved: false,
    ipf: { chair: done("chair3", 6), dean: null },
    checks: { agencyAnnouncement: done("gm1", 12), responseForm: done("gm1", 9), budgetJustification: done("gm1", 6) },
    packet: packet("Dr. Jamie Ortiz", [{ name: "Dr. Helen Osei", role: "Co-PI" }, { name: "City Library partner", role: "Community partner" }],
      { personnel: 180000, fringe: 54000, equipment: 25000, supplies: 30000, travel: 12500, participantSupport: 90000, contractual: 30000, other: 4000, indirect: 73500 }, 52),
    changeLog: [{ at: at(2), by: "fac3", field: "Budget: Travel", from: "$8,000", to: "$12,500" }],
    log: [
      log(60, "fac3", "Intake submitted by Dr. Jamie Ortiz."),
      log(58, "chair3", S.supervisor + ": approved by Dr. Helen Osei (Supervisor / Department Chair)."),
      log(55, "dean1", gate("gate1", "dean1")),
      log(12, "gm1", "Draft sent to the Dean by David Hawkins. " + S.gate2 + " is open."),
      log(6, "chair3", "IPF signed (Chair line) by Dr. Helen Osei (Supervisor / Department Chair)."),
      log(6, "gm1", "David Hawkins checked off: Budget justification.", "14:00"),
      log(5, "dean1", gate("gate2", "dean1")),
      log(5, "dean1", "IPF signed (Dean line) by Dr. Renee Calloway (Dean).", "10:30"),
      log(5, null, "Budget package complete. Moved to " + S.readySPO + ".", "11:00"),
      log(2, "fac3", "Budget changed by Dr. Jamie Ortiz after Gate 2 approval. Approval reset and the item went back to " + S.gate2 + ". The Dean's IPF signature was cleared.")
    ]
  }));

  /* P5 — Gate 2 after a RETURN. New funder (8-week intake). The Dean
     returned it with notes; the Grant Manager resubmitted and it went
     back to the gate, where both the Dean and Associate Dean see it. */
  list.push(proposal("P5", {
    proposerId: "fac2", supervisorId: "chair2", piId: "fac2", funderId: "f7",
    opportunity: "Family Literacy Navigators", sponsorDeadline: deadlineIn(18), amount: 350000,
    idea: "Trained parent navigators help families of young children use school and library literacy resources, coordinated with our counseling clinic.",
    program: "Community counseling and family engagement", newFunder: true
  }, {
    intakeDate: daysAgo(62), status: "gate2", supervisorSignedBy: "chair2", reachedGate2: true,
    packet: packet("Dr. Chris Patel", [{ name: "Morgan Lee", role: "Program coordinator" }],
      { personnel: 160000, fringe: 48000, equipment: 0, supplies: 12000, travel: 6000, participantSupport: 70000, contractual: 20000, other: 4000, indirect: 30000 }, 10),
    notes: [{ kind: "Return", at: at(5), by: "dean1", step: S.gate2, text: "Tighten the evaluation metrics: name the baseline and the target for each outcome." }],
    log: [
      log(62, "fac2", "Intake submitted by Dr. Chris Patel."),
      log(60, "chair2", S.supervisor + ": approved by Dr. Tomás Rivera (Supervisor / Department Chair)."),
      log(57, "ad1", gate("gate1", "ad1")),
      log(8, "gm1", "Draft sent to the Dean by David Hawkins. " + S.gate2 + " is open."),
      log(5, "dean1", "Returned by Dr. Renee Calloway (Dean) at " + S.gate2 + ". Sent to the Grant Manager for updates."),
      log(3, "gm1", "Resubmitted by David Hawkins. Back to " + S.gate2 + " (the gate, where both the Dean and the Associate Dean can act).")
    ]
  }));

  /* P6 — With Advancement. Needs portal access only Advancement has,
     so Advancement submits. Portal registration (8-week intake). */
  list.push(proposal("P6", {
    proposerId: "fac4", supervisorId: "chair1", piId: "fac4", funderId: "f6",
    opportunity: "Future Educators Summer Institute", sponsorDeadline: deadlineIn(13), amount: 150000,
    idea: "A two-week summer institute for high school students interested in teaching, with paid internships at partner elementary schools.",
    program: "Teacher Education recruitment", portalRegistration: true, advancementOnlyInfo: true
  }, {
    intakeDate: daysAgo(66), status: "withAdv", supervisorSignedBy: "chair1", reachedGate2: true, gate2Approved: true,
    checks: { finalToAdv: done("dean1", 2) },
    packet: packet("Dr. Ravi Shah", [],
      { personnel: 60000, fringe: 18000, equipment: 0, supplies: 9000, travel: 3000, participantSupport: 50000, contractual: 0, other: 2000, indirect: 8000 }, 0),
    log: [
      log(66, "fac4", "Intake submitted by Dr. Ravi Shah."),
      log(64, "chair1", S.supervisor + ": approved by Dr. Priya Natarajan (Supervisor / Department Chair)."),
      log(61, "dean1", gate("gate1", "dean1")),
      log(9, "gm1", "Draft sent to the Dean by David Hawkins. " + S.gate2 + " is open."),
      log(2, "dean1", gate("gate2", "dean1")),
      log(2, null, "Handed to the Advancement Office to submit (the application needs information only Advancement holds).", "11:00")
    ]
  }));

  /* P7 — Grant Manager submitting. The proposer reports to the Dean, so
     the Dean signed the Supervisor step and Gate 1 was skipped as a
     duplicate. Advancement notified. Eligibility question (8 weeks). */
  list.push(proposal("P7", {
    proposerId: "staff1", supervisorId: "dean1", piId: "staff1", funderId: "f5",
    opportunity: "Financial Literacy for First-Generation Students", sponsorDeadline: deadlineIn(12), amount: 100000,
    idea: "Peer coaches deliver money-management workshops to first-generation education majors during their first year.",
    program: "Student support: first-generation students", eligibilityQuestion: true
  }, {
    intakeDate: daysAgo(68), status: "gmSubmitting", supervisorSignedBy: "dean1", reachedGate2: true, gate2Approved: true,
    checks: { finalToAdv: done("dean1", 1) },
    packet: packet("Alex Moreno", [{ name: "Peer coaching lead (TBD)", role: "Staff" }],
      { personnel: 45000, fringe: 13500, equipment: 0, supplies: 6000, travel: 1500, participantSupport: 30000, contractual: 0, other: 4000, indirect: 0 }, 0),
    log: [
      log(68, "staff1", "Intake submitted by Alex Moreno."),
      log(66, "dean1", S.supervisor + ": approved by Dr. Renee Calloway (Dean)."),
      log(66, null, "Gate 1 skipped as a duplicate: the Dean already approved as first approver.", "11:00"),
      log(9, "gm1", "Draft sent to the Dean by David Hawkins. " + S.gate2 + " is open."),
      log(1, "dean1", gate("gate2", "dean1")),
      log(1, null, "Advancement Office notified. The Grant Manager will submit.", "11:00")
    ]
  }));

  /* P8 — In development, DEAN-INITIATED: skipped the Supervisor step
     and Gate 1. The Dean is the PI, so only the Associate Dean will see
     the gates. Two Advancement side items show amber. */
  list.push(proposal("P8", {
    proposerId: "dean1", supervisorId: "", piId: "dean1", funderId: "f1",
    opportunity: "Rural Teacher Retention Research Network", sponsorDeadline: deadlineIn(45), amount: 900000,
    idea: "A research network with four rural districts that tests mentoring and housing supports for early-career teachers.",
    program: "College-wide research priority", leaderInitiated: "dean", advLetters: true, multiFunder: true
  }, {
    intakeDate: daysAgo(8), status: "development",
    packet: packet("Dr. Renee Calloway", [{ name: "Dr. Dana Kim", role: "Co-PI" }, { name: "Dr. Jamie Ortiz", role: "Co-PI" }],
      { personnel: 280000, fringe: 84000, equipment: 0, supplies: 10000, travel: 40000, participantSupport: 0, contractual: 300000, other: 6000, indirect: 180000 }, 52,
      { narrative: "Draft in progress.", attachments: ["Concept_paper.docx"] }),
    log: [
      log(8, "dean1", "Intake submitted by Dr. Renee Calloway."),
      log(8, null, "Dean-initiated: skips the Supervisor step and Gate 1 and starts In development.", "11:00")
    ]
  }));

  /* P9 — Gate 1. STATE OR LOCAL funder, so Sponsored Programs lane.
     A Chair submitted with themselves as PI, so the Chair step was
     skipped. Match = Unsure (counts as Yes): 8 weeks + match request. */
  list.push(proposal("P9", {
    proposerId: "chair3", supervisorId: "chair3", piId: "chair3", funderId: "f4",
    opportunity: "Statewide Literacy Coaching Grant", sponsorDeadline: deadlineIn(60), amount: 400000,
    idea: "Literacy coaches from our department support K-3 teachers in six partner schools, with a shared assessment plan.",
    program: "Literacy and STEM Education", match: "Unsure"
  }, {
    intakeDate: daysAgo(4), status: "gate1",
    log: [
      log(4, "chair3", "Intake submitted by Dr. Helen Osei."),
      log(4, null, "Supervisor step skipped: Dr. Helen Osei is the PI or proposer and can't approve their own proposal. Moved up to Gate 1.", "11:00")
    ]
  }));

  /* P10 — Supervisor / Chair review. The proposer reports to the
     Associate Dean, so the Associate Dean is the Supervisor reviewer.
     Gate 1 will then go to the Dean only. */
  list.push(proposal("P10", {
    proposerId: "staff2", supervisorId: "ad1", piId: "staff2", funderId: "f2",
    opportunity: "Student Success Coaching Pilot", sponsorDeadline: deadlineIn(50), amount: 600000,
    idea: "Success coaches work with education majors at risk of leaving the program, using early-alert data from advising.",
    program: "Student Success Center"
  }, {
    intakeDate: daysAgo(2), status: "supervisor",
    log: [log(2, "staff2", "Intake submitted by Morgan Lee.")]
  }));

  /* P11 — Go / no-go. LATE INTAKE (less than 6 weeks before the
     deadline). The Associate Dean is the PI, so the Dean decides. */
  list.push(proposal("P11", {
    proposerId: "fac2", supervisorId: "chair2", piId: "ad1", funderId: "f5",
    opportunity: "Community Counseling Clinic Expansion", sponsorDeadline: deadlineIn(20), amount: 250000,
    idea: "Extends clinic hours and adds bilingual counselors-in-training to serve families on the clinic's waitlist.",
    program: "Community counseling clinic"
  }, {
    intakeDate: T, status: "goNoGo",
    log: [
      log(0, "fac2", "Intake submitted by Dr. Chris Patel.", "08:00"),
      log(0, null, "Late intake: it came in after the on-time date. A go / no-go decision is needed first.", "08:01")
    ]
  }));

  /* P12 — Not pursued. Late intake; the Associate Dean chose no-go. */
  list.push(proposal("P12", {
    proposerId: "fac1", supervisorId: "chair1", piId: "fac1", funderId: "f3",
    opportunity: "Makerspaces for Future Teachers", sponsorDeadline: deadlineIn(15), amount: 500000,
    idea: "Equip makerspaces at two partner high schools where teacher candidates lead design projects.",
    program: "Teacher Education"
  }, {
    intakeDate: daysAgo(3), status: "notPursued",
    notes: [{ kind: "No-go", at: at(1), by: "ad1", step: S.goNoGo, text: "Not enough time to build the required regional partnerships. Let's target the next cycle." }],
    log: [
      log(3, "fac1", "Intake submitted by Dr. Dana Kim."),
      log(3, null, "Late intake: it came in after the on-time date. A go / no-go decision is needed first.", "10:01"),
      log(1, "ad1", "No-go: Dr. Marcus Webb (Associate Dean) decided not to pursue this late intake.")
    ]
  }));

  /* P13 — Declined at Gate 1. A Chair proposed for a faculty PI in
     their own department; the Chair was skipped as proposer. */
  list.push(proposal("P13", {
    proposerId: "chair2", supervisorId: "chair2", piId: "fac2", funderId: "f6",
    opportunity: "Teacher Wellness Retreats", sponsorDeadline: deadlineIn(70), amount: 80000,
    idea: "Weekend wellness retreats for early-career teachers in partner districts, led by counseling faculty.",
    program: "Counseling and Human Services"
  }, {
    intakeDate: daysAgo(9), status: "declined",
    notes: [{ kind: "Decline", at: at(2), by: "dean1", step: S.gate1, text: "Good idea, but it overlaps with the clinic expansion and our current partner capacity. Let's revisit next year." }],
    log: [
      log(9, "chair2", "Intake submitted by Dr. Tomás Rivera."),
      log(9, null, "Supervisor step skipped: Dr. Tomás Rivera is the PI or proposer and can't approve their own proposal. Moved up to Gate 1.", "11:00"),
      log(2, "dean1", "Declined at " + S.gate1 + " by Dr. Renee Calloway (Dean). The item is closed.")
    ]
  }));

  return list;
}

// Everything the demo saves, in one object.
// The demo date (a pretend "today" in January) is picked first, and
// every sample date is counted from it.
function buildSampleState() {
  DemoClock.demoDay = upcomingDemoDay();
  var settings = defaultSettings();
  var funders = sampleFunders();
  return {
    demoDate: DemoClock.demoDay,
    settings: settings,
    funders: funders,
    proposals: sampleProposals(settings, funders),
    nextId: 14,
    viewer: { role: "gm", personId: "gm1" }
  };
}
