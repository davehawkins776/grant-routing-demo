/* =====================================================================
   workflow.js — THE RULES ONLY
   ---------------------------------------------------------------------
   This file decides:
     • where a new intake goes first (late? Dean-initiated? Chair is PI?)
     • who is allowed to act on a proposal right now
     • what happens when someone clicks Approve, Return, Decline, etc.
     • the budget reset rule, the red flag, late / at-risk flags,
       and escalation banners

   It does not draw anything on screen. app.js asks this file
   "what can this person do?" and "do this action", then redraws.

   Words used below:
     p         = one proposal
     settings  = the office's Settings (people, lead times, holidays…)
     viewerId  = the id of the person currently selected in "View as"
   ===================================================================== */

/* ---------- Status keys, in the order they happen ----------------- */
var STATUS_ORDER = [
  "goNoGo", "supervisor", "gate1", "development", "gate2",
  "approved", "readySPO", "withAdv", "gmSubmitting",
  "submitted", "notPursued", "declined"
];
var CLOSED_STATUSES = ["submitted", "notPursued", "declined"];

// The statuses before Gate 2 has been approved (used for escalation
// and for the red budget-package flag).
var BEFORE_GATE2_APPROVAL = ["goNoGo", "supervisor", "gate1", "development", "gate2"];

// The exact error text required by the build request (check 11).
var NOTES_REQUIRED_MESSAGE = "Please leave feedback for the return.";

/* ---------- Small helpers ------------------------------------------ */

function findPerson(settings, id) {
  for (var i = 0; i < settings.people.length; i++) {
    if (settings.people[i].id === id) return settings.people[i];
  }
  return null;
}

function personName(settings, id) {
  var person = findPerson(settings, id);
  return person ? person.name : "(no longer in Settings)";
}

function peopleWithRole(settings, role) {
  return settings.people.filter(function (person) { return person.role === role; });
}

function roleLabel(settings, role) {
  return settings.roleLabels[role] || role;
}

function personRole(settings, id) {
  var person = findPerson(settings, id);
  return person ? person.role : "";
}

function statusName(settings, status) {
  return settings.stepNames[status] || status;
}

// A date-and-time stamp for logs, e.g. "2026-11-25T14:05"
function stamp() {
  var now = DemoClock.now();
  return formatDay(now) + "T" + String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
}

function addLog(p, byId, text) {
  p.log.push({ at: stamp(), by: byId, text: text });
}

function isClosed(p) {
  return CLOSED_STATUSES.indexOf(p.status) !== -1;
}

/* ---------- Lanes --------------------------------------------------
   Federal and State or local  -> Sponsored Programs lane ("spo")
   Corporate and Foundation    -> Advancement lane ("adv")            */
function laneOf(p) {
  var type = p.intake.funderType;
  return (type === "Federal" || type === "State or local") ? "spo" : "adv";
}

/* ---------- No self-approval ---------------------------------------
   The PI and the proposer can never review their own proposal. */
function excludedIds(p) {
  return [p.intake.piId, p.intake.proposerId];
}

function isExcluded(p, id) {
  return excludedIds(p).indexOf(id) !== -1;
}

/* ---------- Who reviews each step ---------------------------------- */

// Gates 1 and 2: the Dean and the Associate Dean both see the item.
// Anyone who is the PI or proposer is left out ("only the other one sees it").
// At Gate 1 only: if the Associate Dean already signed the Supervisor step
// (staff who report to the Associate Dean), Gate 1 goes to the Dean only.
function gateReviewers(p, settings, gate) {
  var leaders = peopleWithRole(settings, "dean").concat(peopleWithRole(settings, "assocDean"));
  return leaders
    .filter(function (person) { return !isExcluded(p, person.id); })
    .filter(function (person) {
      if (gate === "gate1" && person.role === "assocDean" &&
          personRole(settings, p.supervisorSignedBy) === "assocDean") return false;
      return true;
    })
    .map(function (person) { return person.id; });
}

// Late-intake go/no-go: the Associate Dean decides, or the Dean if the
// Associate Dean is the PI (or the proposer).
function goNoGoDeciders(p, settings) {
  var ads = peopleWithRole(settings, "assocDean").filter(function (x) { return !isExcluded(p, x.id); });
  if (ads.length) return ads.map(function (x) { return x.id; });
  return peopleWithRole(settings, "dean").filter(function (x) { return !isExcluded(p, x.id); })
    .map(function (x) { return x.id; });
}

// Escalation banner for "1 business day before": the Associate Dean,
// or the Dean if the Associate Dean is the PI.
function escalationLeaders(p, settings) {
  return goNoGoDeciders(p, settings);
}

// Who signs the "Chair" line of the IPF: the supervisor / chair, unless
// they are the PI or proposer — then the Dean signs it.
function chairLineSigners(p, settings) {
  var sup = p.intake.supervisorId;
  if (sup && findPerson(settings, sup) && !isExcluded(p, sup)) return [sup];
  return peopleWithRole(settings, "dean").map(function (x) { return x.id; });
}

// Who signs the "Dean" line of the IPF: the Dean (always — the Dean signs
// even when the Dean is the PI, per the office's answer).
function deanLineSigners(p, settings) {
  return peopleWithRole(settings, "dean").map(function (x) { return x.id; });
}

/* ---------- Dates for this proposal (from dates.js) ---------------- */

function milestoneDue(p, settings, key) {
  var list = milestoneDates(laneOf(p), p.intake, settings);
  for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i].due;
  return null;
}

function isLateIntake(p, settings) {
  return p.intakeDate > milestoneDue(p, settings, "intake");
}

function isLeaderInitiated(p) {
  return p.intake.leaderInitiated === "dean" || p.intake.leaderInitiated === "assocDean";
}

/* ---------- Starting a new proposal --------------------------------- */

function emptyPacket(intake) {
  return {
    team: [{ name: intake.piName || "", role: "PI" }],
    budget: { personnel: 0, fringe: 0, equipment: 0, supplies: 0, travel: 0,
              participantSupport: 0, contractual: 0, other: 0, indirect: 0 },
    indirectRate: 0,
    matchSource: "", matchAmount: 0,
    disbursementPlan: "", narrative: "",
    dataNeeds: "", dataBaseline: "", dataMetrics: "",
    timeline: "", attachments: []
  };
}

// Where does the item go after intake (and after a "Go")?
// No self-approval: if the supervisor is the PI or proposer, skip up to Gate 1.
function stepAfterGoNoGo(p, settings) {
  var sup = p.intake.supervisorId;
  if (!sup || !findPerson(settings, sup)) return "gate1";
  if (isExcluded(p, sup)) {
    addLog(p, null, "Supervisor step skipped: " + personName(settings, sup) +
      " is the PI or proposer and can't approve their own proposal. Moved up to Gate 1.");
    return "gate1";
  }
  return "supervisor";
}

// Build a brand-new proposal from the intake form and route it.
function createProposal(id, intake, settings) {
  var p = {
    id: id,
    intake: intake,
    intakeDate: todayText(),
    status: "",
    returned: null,          // set while the item is back with the Grant Manager
    supervisorSignedBy: null,
    reachedGate2: false,
    gate2Approved: false,
    ipf: { chair: null, dean: null },
    checks: {},              // checklist items: key -> { by, at }
    packet: emptyPacket(intake),
    log: [], notes: [], changeLog: []
  };
  addLog(p, intake.proposerId, "Intake submitted by " + personName(settings, intake.proposerId) + ".");

  if (isLeaderInitiated(p)) {
    addLog(p, null, (intake.leaderInitiated === "dean" ? "Dean" : "Associate Dean") +
      "-initiated: skips the Supervisor step and Gate 1 and starts In development.");
    p.status = "development";
  } else if (isLateIntake(p, settings)) {
    addLog(p, null, "Late intake: it came in after the on-time date (" +
      prettyDay(milestoneDue(p, settings, "intake")) + "). A go / no-go decision is needed first.");
    p.status = "goNoGo";
  } else {
    p.status = stepAfterGoNoGo(p, settings);
  }
  return p;
}

/* ---------- Budget package (Sponsored Programs lane) --------------- */

function packageMissing(p) {
  var missing = [];
  if (!p.checks.budgetJustification) missing.push("budget justification");
  if (!p.ipf.chair) missing.push("IPF signature (Chair line)");
  if (!p.ipf.dean) missing.push("IPF signature (Dean line)");
  return missing;
}

// When Gate 2 is approved AND the package is complete, move on
// automatically to Ready for Sponsored Programs.
function tryAdvanceToReady(p, settings) {
  if (laneOf(p) === "spo" && p.status === "approved" && !p.returned && packageMissing(p).length === 0) {
    p.status = "readySPO";
    addLog(p, null, "Budget package complete. Moved to " + statusName(settings, "readySPO") + ".");
  }
}

// Advancement lane: Gate 2 approval hands the item straight to Advancement.
function handToAdvancement(p, settings, byId) {
  p.checks.finalToAdv = { by: byId, at: stamp() };
  if (p.intake.advancementOnlyInfo) {
    p.status = "withAdv";
    addLog(p, null, "Handed to the " + roleLabel(settings, "adv") +
      " to submit (the application needs information only Advancement holds).");
  } else {
    p.status = "gmSubmitting";
    addLog(p, null, roleLabel(settings, "adv") + " notified. The " + roleLabel(settings, "gm") + " will submit.");
  }
}

/* ---------- Red flag (check 6) --------------------------------------
   Sponsored Programs lane: at Friday 9:00 AM one week out, if the budget
   justification or either IPF signature is missing, the item turns red. */
function isRed(p, settings) {
  if (laneOf(p) !== "spo" || isClosed(p)) return false;
  if (p.status === "readySPO") return false;
  var friday = fridayOut(p.intake.sponsorDeadline, settings.leadTimes.spo.budgetPackageFridayWeeks, settings.holidays);
  var cutoff = parseDay(friday);
  cutoff.setHours(9, 0, 0, 0);
  return DemoClock.now() >= cutoff && packageMissing(p).length > 0;
}

/* ---------- What can this person do right now? ---------------------
   Returns a list of action names, e.g. ["approve", "return"]. */
function availableActions(p, viewerId, settings) {
  if (isClosed(p) || !viewerId) return [];
  var role = personRole(settings, viewerId);
  var actions = [];

  if (p.returned) {
    // While returned, only the Grant Manager acts (they resubmit).
    if (role === "gm") actions.push("resubmit");
  } else {
    switch (p.status) {
      case "goNoGo":
        if (goNoGoDeciders(p, settings).indexOf(viewerId) !== -1) actions.push("go", "noGo");
        break;
      case "supervisor":
        if (p.intake.supervisorId === viewerId) actions.push("approve", "return");
        break;
      case "gate1":
        if (gateReviewers(p, settings, "gate1").indexOf(viewerId) !== -1) actions.push("approve", "return", "decline");
        break;
      case "development":
        if (role === "gm") actions.push("sendToGate2");
        break;
      case "gate2":
        if (gateReviewers(p, settings, "gate2").indexOf(viewerId) !== -1) actions.push("approve", "return");
        break;
      case "readySPO":
        if (role === "spo") actions.push("submit", "return");
        break;
      case "withAdv":
        if (role === "adv") actions.push("submit", "return");
        break;
      case "gmSubmitting":
        if (role === "gm") actions.push("submit");
        break;
    }
  }

  // IPF signatures (Sponsored Programs lane), from In development onward,
  // until the item reaches Ready for Sponsored Programs.
  if (laneOf(p) === "spo" && ["development", "gate2", "approved"].indexOf(p.status) !== -1) {
    if (!p.ipf.chair && chairLineSigners(p, settings).indexOf(viewerId) !== -1) actions.push("signIpfChair");
    if (!p.ipf.dean && deanLineSigners(p, settings).indexOf(viewerId) !== -1) actions.push("signIpfDean");
  }
  return actions;
}

// Is this item "waiting for" this person? (Used for the "Waiting for you" list.)
function isWaitingFor(p, viewerId, settings) {
  if (availableActions(p, viewerId, settings).length) return true;
  // The Grant Manager is also "up" when the budget justification is the missing piece.
  return personRole(settings, viewerId) === "gm" && laneOf(p) === "spo" &&
    p.status === "approved" && !p.checks.budgetJustification;
}

/* ---------- Doing an action -----------------------------------------
   Returns { ok: true } or { ok: false, error: "message" }.
   Nothing changes when ok is false. */
function doAction(p, action, viewerId, settings, notes) {
  if (availableActions(p, viewerId, settings).indexOf(action) === -1) {
    return { ok: false, error: "That action isn't available to you right now." };
  }
  notes = (notes || "").trim();
  var who = personName(settings, viewerId);
  var role = personRole(settings, viewerId);
  var here = statusName(settings, p.status);

  // Return and Decline both need notes. Check BEFORE changing anything.
  if ((action === "return" || action === "decline") && !notes) {
    return { ok: false, error: NOTES_REQUIRED_MESSAGE };
  }

  switch (action) {
    case "go":
      addLog(p, viewerId, "Go: " + who + " (" + roleLabel(settings, role) + ") approved the late intake to proceed." + (notes ? " Notes: " + notes : ""));
      p.status = stepAfterGoNoGo(p, settings);
      break;

    case "noGo":
      if (notes) p.notes.push({ kind: "No-go", at: stamp(), by: viewerId, step: here, text: notes });
      addLog(p, viewerId, "No-go: " + who + " (" + roleLabel(settings, role) + ") decided not to pursue this late intake.");
      p.status = "notPursued";
      break;

    case "approve":
      if (p.status === "supervisor") {
        p.supervisorSignedBy = viewerId;
        addLog(p, viewerId, here + ": approved by " + who + " (" + roleLabel(settings, role) + ").");
        if (role === "dean") {
          addLog(p, null, "Gate 1 skipped as a duplicate: the Dean already approved as first approver.");
          p.status = "development";
        } else {
          p.status = "gate1";
        }
      } else if (p.status === "gate1" || p.status === "gate2") {
        addLog(p, viewerId, gateSignText(settings, here, viewerId));
        if (p.status === "gate1") {
          p.status = "development";
        } else {
          p.gate2Approved = true;
          if (laneOf(p) === "spo") {
            p.status = "approved";
            var missing = packageMissing(p);
            if (missing.length) addLog(p, null, "Waiting on the budget package: " + missing.join(", ") + ".");
            tryAdvanceToReady(p, settings);
          } else {
            handToAdvancement(p, settings, viewerId);
          }
        }
      }
      break;

    case "return":
      p.notes.push({ kind: "Return", at: stamp(), by: viewerId, step: here, text: notes });
      p.returned = { status: p.status, by: viewerId, at: stamp() };
      addLog(p, viewerId, "Returned by " + who + " (" + roleLabel(settings, role) + ") at " + here +
        ". Sent to the " + roleLabel(settings, "gm") + " for updates.");
      break;

    case "decline":
      p.notes.push({ kind: "Decline", at: stamp(), by: viewerId, step: here, text: notes });
      addLog(p, viewerId, "Declined at " + here + " by " + who + " (" + roleLabel(settings, role) + "). The item is closed.");
      p.status = "declined";
      break;

    case "resubmit":
      var backTo = p.returned.status;
      var target = (backTo === "gate1" || backTo === "gate2")
        ? "the gate, where both the Dean and the Associate Dean can act"
        : personName(settings, p.returned.by) + ", who returned it";
      addLog(p, viewerId, "Resubmitted by " + who + ". Back to " + statusName(settings, backTo) + " (" + target + ").");
      p.returned = null;
      break;

    case "sendToGate2":
      p.status = "gate2";
      p.reachedGate2 = true;
      addLog(p, viewerId, "Draft sent to the Dean by " + who + ". " + statusName(settings, "gate2") + " is open.");
      break;

    case "submit":
      if (role === "spo") addLog(p, viewerId, "Compliance and indirect costs reviewed. Submitted to the sponsor by " + who + " (" + roleLabel(settings, "spo") + ", authorized official).");
      else if (role === "adv") addLog(p, viewerId, "Submitted to the funder by " + who + " (" + roleLabel(settings, "adv") + ").");
      else addLog(p, viewerId, "Submitted to the funder by " + who + " (" + roleLabel(settings, "gm") + ").");
      p.status = "submitted";
      break;

    case "signIpfChair":
      p.ipf.chair = { by: viewerId, at: stamp() };
      addLog(p, viewerId, "IPF signed (Chair line) by " + who + " (" + roleLabel(settings, role) + ").");
      tryAdvanceToReady(p, settings);
      break;

    case "signIpfDean":
      p.ipf.dean = { by: viewerId, at: stamp() };
      addLog(p, viewerId, "IPF signed (Dean line) by " + who + " (" + roleLabel(settings, role) + ").");
      tryAdvanceToReady(p, settings);
      break;
  }
  return { ok: true };
}

// "Approved by the Associate Dean (Name) on behalf of the Dean." (check 13)
function gateSignText(settings, gateName, viewerId) {
  var name = personName(settings, viewerId);
  if (personRole(settings, viewerId) === "assocDean") {
    return gateName + ": Approved by the " + roleLabel(settings, "assocDean") + " (" + name + ") on behalf of the " + roleLabel(settings, "dean") + ".";
  }
  return gateName + ": Approved by the " + roleLabel(settings, "dean") + " (" + name + ").";
}

/* ---------- Checklist items -----------------------------------------
   Grant Manager: match signatures, agency announcement, response form,
                  budget justification.
   Advancement:   side items on Sponsored Programs-lane proposals. */
var GM_CHECKS = ["matchChair", "matchDean", "matchAVP", "matchProvost", "agencyAnnouncement", "responseForm", "budgetJustification"];
var ADV_SIDE_ITEMS = [
  { key: "advCorpMatch", intakeField: "corpMatch", label: "Advancement agrees to the corporate or foundation match" },
  { key: "advLetters", intakeField: "advLetters", label: "Advancement notified before letters from its contacts are requested",
    why: "Why: Advancement may already be working with this contact on a gift or other request. Telling them first avoids duplicate or conflicting asks." },
  { key: "advMultiFunder", intakeField: "multiFunder", label: "Advancement has reviewed the full multi-funder plan" }
];

function canToggleCheck(p, key, viewerId, settings) {
  if (isClosed(p)) return false;
  var role = personRole(settings, viewerId);
  if (GM_CHECKS.indexOf(key) !== -1) {
    if (key === "budgetJustification" && p.status === "readySPO") return false;
    return role === "gm";
  }
  if (key.indexOf("adv") === 0) return role === "adv";
  return false;
}

function toggleCheck(p, key, viewerId, settings) {
  if (!canToggleCheck(p, key, viewerId, settings)) return { ok: false, error: "Only the assigned office can check this off." };
  var label = checkLabel(key);
  if (p.checks[key]) {
    delete p.checks[key];
    addLog(p, viewerId, personName(settings, viewerId) + " unchecked: " + label + ".");
  } else {
    p.checks[key] = { by: viewerId, at: stamp() };
    addLog(p, viewerId, personName(settings, viewerId) + " checked off: " + label + ".");
    tryAdvanceToReady(p, settings);
  }
  return { ok: true };
}

function checkLabel(key) {
  var labels = {
    matchChair: "Match request: Chair signature", matchDean: "Match request: Dean signature",
    matchAVP: "Match request: AVP for Research signature", matchProvost: "Match request: Provost signature",
    agencyAnnouncement: "Agency announcement to Sponsored Programs",
    responseForm: "Faculty Proposal Submission Response Form",
    budgetJustification: "Budget justification"
  };
  ADV_SIDE_ITEMS.forEach(function (item) { labels[item.key] = item.label; });
  return labels[key] || key;
}

// Side items that apply to this proposal (Sponsored Programs lane only).
function sideItemsFor(p) {
  if (laneOf(p) !== "spo") return [];
  return ADV_SIDE_ITEMS.filter(function (item) { return p.intake[item.intakeField]; });
}

/* ---------- Editing the development packet -------------------------- */

var BUDGET_CATEGORIES = [
  ["personnel", "Personnel"], ["fringe", "Fringe"], ["equipment", "Equipment"],
  ["supplies", "Supplies"], ["travel", "Travel"], ["participantSupport", "Participant support"],
  ["contractual", "Contractual"], ["other", "Other"], ["indirect", "Indirect"]
];

var PACKET_TEXT_FIELDS = [
  ["matchSource", "Match source"], ["matchAmount", "Match amount"],
  ["disbursementPlan", "Disbursement plan"], ["narrative", "Program narrative"],
  ["dataNeeds", "Data: needs"], ["dataBaseline", "Data: baseline"], ["dataMetrics", "Data: evaluation metrics"],
  ["timeline", "Timeline"]
];

function canEditPacket(p, viewerId, settings) {
  if (isClosed(p) || !viewerId) return false;
  return viewerId === p.intake.proposerId || personRole(settings, viewerId) === "gm";
}

// Save packet changes, record each change in the change log, and apply
// the budget reset rule (check 7).
function editPacket(p, newPacket, viewerId, settings) {
  if (!canEditPacket(p, viewerId, settings)) return { ok: false, error: "Only the proposer and the Grant Manager can edit the packet." };
  var old = p.packet;
  var changes = [];
  var budgetChanged = false;

  BUDGET_CATEGORIES.forEach(function (cat) {
    var a = Number(old.budget[cat[0]]) || 0, b = Number(newPacket.budget[cat[0]]) || 0;
    if (a !== b) { changes.push(["Budget: " + cat[1], money(a), money(b)]); budgetChanged = true; }
  });
  if ((Number(old.indirectRate) || 0) !== (Number(newPacket.indirectRate) || 0)) {
    changes.push(["Indirect cost rate", old.indirectRate + "%", newPacket.indirectRate + "%"]);
    budgetChanged = true;
  }
  PACKET_TEXT_FIELDS.forEach(function (f) {
    if (String(old[f[0]]) !== String(newPacket[f[0]])) changes.push([f[1], shorten(old[f[0]]), shorten(newPacket[f[0]])]);
  });
  if (JSON.stringify(old.team) !== JSON.stringify(newPacket.team)) {
    changes.push(["Team", teamText(old.team), teamText(newPacket.team)]);
  }
  if (JSON.stringify(old.attachments) !== JSON.stringify(newPacket.attachments)) {
    changes.push(["Attachments", old.attachments.join(", "), newPacket.attachments.join(", ")]);
  }

  if (!changes.length) return { ok: true, changes: 0, reset: false };

  p.packet = newPacket;
  changes.forEach(function (c) {
    p.changeLog.push({ at: stamp(), by: viewerId, field: c[0], from: c[1], to: c[2] });
  });

  // Budget reset: a budget or indirect-rate change after Gate 2 approval
  // (and before Submitted) sends the item back to Gate 2 and clears the
  // Dean's IPF signature. This wins over the return rule.
  var reset = false;
  if (budgetChanged && p.gate2Approved && p.status !== "submitted") {
    reset = true;
    p.gate2Approved = false;
    p.ipf.dean = null;
    p.returned = null;
    delete p.checks.finalToAdv;
    p.status = "gate2";
    addLog(p, viewerId, "Budget changed by " + personName(settings, viewerId) + " after Gate 2 approval. " +
      "Approval reset and the item went back to " + statusName(settings, "gate2") +
      ". The Dean's IPF signature was cleared.");
  }
  return { ok: true, changes: changes.length, reset: reset };
}

function money(n) {
  return "$" + Number(n || 0).toLocaleString("en-US");
}
function shorten(text) {
  text = String(text == null ? "" : text);
  return text.length > 60 ? text.slice(0, 57) + "…" : text;
}
function teamText(team) {
  return team.map(function (m) { return m.name + (m.role ? " (" + m.role + ")" : ""); }).join("; ");
}

/* ---------- Milestones with done / late / at-risk ------------------- */

function milestoneDone(p, key) {
  switch (key) {
    case "intake": return true;
    case "draftToDean": return p.reachedGate2 || p.gate2Approved;
    case "gate2": return p.gate2Approved;
    case "ipfChair": return !!p.ipf.chair;
    case "ipfDean": return !!p.ipf.dean;
    case "finalToSPO": return p.status === "readySPO" || p.status === "submitted";
    case "sponsorDeadline": return p.status === "submitted";
    default: return !!p.checks[key];
  }
}

// Each milestone gets a "state": done, late, atRisk, upcoming, or closed.
function milestones(p, settings) {
  var today = todayText();
  var H = settings.holidays;
  var closedEarly = p.status === "notPursued" || p.status === "declined";
  return milestoneDates(laneOf(p), p.intake, settings).map(function (m) {
    var done = milestoneDone(p, m.key);
    var state;
    if (m.key === "intake") {
      state = isLateIntake(p, settings) ? "lateIntake" : "done";
    } else if (done) state = "done";
    else if (closedEarly) state = "closed";
    else if (m.due < today) state = "late";
    else if (workingDaysBetween(today, m.due, H) <= settings.leadTimes.atRiskBusinessDays) state = "atRisk";
    else state = "upcoming";
    return { key: m.key, label: m.label, due: m.due, time: m.time, note: m.note, moved: m.moved,
             done: done, state: state };
  });
}

/* ---------- Flags for the dashboard -------------------------------- */
function flagsFor(p, settings) {
  var result = { late: false, lateIntake: false, atRisk: false, red: false, reasons: [] };
  if (isClosed(p)) return result;
  result.lateIntake = isLateIntake(p, settings);
  if (result.lateIntake) result.reasons.push("Intake came in late");
  milestones(p, settings).forEach(function (m) {
    if (m.state === "late") { result.late = true; result.reasons.push("Past due: " + m.label); }
    if (m.state === "atRisk") { result.atRisk = true; result.reasons.push("Due soon: " + m.label); }
  });
  if (result.lateIntake) result.late = true;
  result.red = isRed(p, settings);
  if (result.red) result.reasons.unshift("Budget package incomplete at the Friday 9:00 AM cutoff: " + packageMissing(p).join(", "));
  return result;
}

/* ---------- Escalation banners (check 5) ---------------------------
   If Gate 2 hasn't been acted on: the Grant Manager sees a banner 3
   business days before it's due, and the Associate Dean 1 business day
   before (the Dean instead, if the Associate Dean is the PI). */
function escalationBanners(proposals, viewerId, settings) {
  var today = todayText();
  var role = personRole(settings, viewerId);
  var E = settings.leadTimes.escalation;
  var banners = [];
  proposals.forEach(function (p) {
    if (isClosed(p) || p.gate2Approved) return;
    if (BEFORE_GATE2_APPROVAL.indexOf(p.status) === -1) return;
    var due = milestoneDue(p, settings, "gate2");
    var gmFrom = businessDaysOut(due, E.gmBusinessDays, settings.holidays);
    var leaderFrom = businessDaysOut(due, E.adBusinessDays, settings.holidays);
    var text = "Escalation: Gate 2 for “" + p.intake.opportunity + "” (" + p.id + ") is due " +
      prettyDay(due) + " and hasn't been acted on.";
    if (role === "gm" && today >= gmFrom) banners.push({ id: p.id, text: text });
    else if (escalationLeaders(p, settings).indexOf(viewerId) !== -1 && today >= leaderFrom) banners.push({ id: p.id, text: text });
  });
  return banners;
}

/* ---------- "Current step" text for the dashboard ------------------ */
function currentStepText(p, settings) {
  function names(ids) { return ids.map(function (id) { return personName(settings, id); }).join(" or "); }
  if (p.status === "submitted") return "Done";
  if (isClosed(p)) return "Closed";
  if (p.returned) return "With the " + roleLabel(settings, "gm") + " for updates (returned by " + personName(settings, p.returned.by) + ")";
  switch (p.status) {
    case "goNoGo": return "Go / no-go decision: " + names(goNoGoDeciders(p, settings));
    case "supervisor": return "Waiting on " + personName(settings, p.intake.supervisorId);
    case "gate1": return "Waiting on " + names(gateReviewers(p, settings, "gate1"));
    case "development": return roleLabel(settings, "gm") + " developing it with the team";
    case "gate2": return "Waiting on " + names(gateReviewers(p, settings, "gate2"));
    case "approved": return "Waiting on budget package: " + packageMissing(p).join(", ");
    case "readySPO": return roleLabel(settings, "spo") + ": compliance review and submission";
    case "withAdv": return roleLabel(settings, "adv") + " submitting";
    case "gmSubmitting": return roleLabel(settings, "gm") + " submitting (" + roleLabel(settings, "adv") + " notified)";
  }
  return "";
}
