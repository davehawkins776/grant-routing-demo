/* =====================================================================
   app.js — DRAWS THE SCREENS AND HANDLES CLICKS
   ---------------------------------------------------------------------
   How it works, in short:
     1. All the demo's data lives in one object called "state"
        (settings, funders, proposals, and who you're viewing as).
     2. state is saved to the browser (localStorage) after every change.
     3. The address bar decides which screen to draw:
          #dashboard   #intake   #funders   #settings   #proposal/P3
     4. render() draws that screen from scratch. Every click that
        changes something calls save() and then render() again.

   The rules (who can approve, what happens next) are NOT in this file.
   They're in workflow.js. Date math is in dates.js.
   ===================================================================== */

// The "v2" means saves from older versions of the demo are ignored,
// so every visitor starts with the current sample data.
var STORAGE_KEY = "grantRoutingDemo.v2";
var ROLE_ORDER = ["proposer", "chair", "assocDean", "dean", "gm", "spo", "adv"];
var FUNDER_TYPES = ["Federal", "State or local", "Corporate", "Foundation"];

var state = loadState();
var flash = null;            // a one-time message shown at the top of the next screen
var statusFilter = "";       // dashboard filter ("" = show all)
var settingsDraft = null;    // a working copy while the Settings screen is open

/* ---------- Saving and loading ------------------------------------- */

function loadState() {
  try {
    var saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    // Use the saved demo only if it has a demo date (older saves don't).
    if (saved && saved.demoDate) {
      DemoClock.demoDay = saved.demoDate;
      return saved;
    }
  } catch (e) { /* storage blocked or broken: fall back to sample data */ }
  return buildSampleState();
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch (e) { /* if the browser won't save, the demo still works until you leave */ }
}

/* ---------- Small helpers ------------------------------------------ */

// Make text safe to put inside HTML (so typed text can't break the page).
function esc(text) {
  return String(text == null ? "" : text)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function $(selector) { return document.querySelector(selector); }

function viewerId() { return state.viewer.personId; }
function viewerRole() { return state.viewer.role; }
function S() { return state.settings; }

function findProposal(id) {
  return state.proposals.filter(function (p) { return p.id === id; })[0];
}

function laneName(p) {
  return laneOf(p) === "spo" ? "Sponsored Programs lane" : "Advancement lane";
}

// "2026-11-20T10:00" -> "Fri, Nov 20, 2026, 10:00"
function prettyStamp(s) {
  if (!s) return "";
  var parts = s.split("T");
  return prettyDay(parts[0]) + (parts[1] ? ", " + parts[1] : "");
}

function personLabel(id) {
  var person = findPerson(S(), id);
  if (!person) return "(no longer in Settings)";
  return person.name + " (" + roleLabel(S(), person.role) + ")";
}

function statusBadge(p) {
  return '<span class="badge status-' + esc(p.status) + '">' + esc(statusName(S(), p.status)) + "</span>";
}

function flagBadges(p) {
  var f = flagsFor(p, S());
  var out = [];
  if (f.red) out.push('<span class="flag flag-red">Red: budget package</span>');
  if (f.late) out.push('<span class="flag flag-late">Late</span>');
  if (f.atRisk) out.push('<span class="flag flag-risk">At risk</span>');
  if (!out.length) out.push(isClosed(p) ? '<span class="flag flag-none">—</span>' : '<span class="flag flag-ok">On track</span>');
  return out.join(" ");
}

function showFlash() {
  if (!flash) return "";
  var html = '<div class="flash flash-' + flash.kind + '" role="status">' + esc(flash.text) + "</div>";
  flash = null;
  return html;
}

/* ---------- Top bar: "View as" ------------------------------------- */

function renderViewAs() {
  var roleSelect = $("#viewRole");
  roleSelect.innerHTML = ROLE_ORDER.map(function (r) {
    return '<option value="' + r + '"' + (r === viewerRole() ? " selected" : "") + ">" + esc(roleLabel(S(), r)) + "</option>";
  }).join("");

  var people = peopleWithRole(S(), viewerRole());
  var personSelect = $("#viewPerson");
  personSelect.innerHTML = people.map(function (person) {
    return '<option value="' + esc(person.id) + '"' + (person.id === viewerId() ? " selected" : "") + ">" + esc(person.name) + "</option>";
  }).join("") || '<option value="">(nobody in this role yet)</option>';
  // Only show the person picker when there's a choice to make.
  personSelect.hidden = people.length < 2;
  $("#viewPersonOnly").textContent = people.length === 1 ? people[0].name : "";
}

function setViewer(role, personId) {
  var people = peopleWithRole(S(), role);
  if (!personId || !people.some(function (x) { return x.id === personId; })) {
    personId = people.length ? people[0].id : "";
  }
  state.viewer = { role: role, personId: personId };
  save();
  render();
}

/* ---------- Router -------------------------------------------------- */

function render() {
  renderViewAs();
  $("#demoDate").textContent = "Demo date: " + prettyDay(todayText());
  var hash = location.hash.replace("#", "") || "dashboard";
  var main = $("#main");
  var page = hash.split("/")[0];

  if (page !== "settings") settingsDraft = null;

  // Highlight the current menu item.
  document.querySelectorAll(".mainnav a").forEach(function (a) {
    if (a.getAttribute("href") === "#" + page) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });

  if (page === "proposal") main.innerHTML = renderProposal(hash.split("/")[1]);
  else if (page === "intake") main.innerHTML = renderIntake();
  else if (page === "funders") main.innerHTML = renderFunders();
  else if (page === "settings") main.innerHTML = renderSettings();
  else main.innerHTML = renderDashboard();

  if (page === "intake") updateIntakeVisibility();
}

/* =====================================================================
   DASHBOARD
   ===================================================================== */

function renderDashboard() {
  var me = viewerId();
  var banners = escalationBanners(state.proposals, me, S());
  var waiting = state.proposals.filter(function (p) { return isWaitingFor(p, me, S()); });
  var mine = state.proposals.filter(function (p) { return p.intake.proposerId === me || p.intake.piId === me; });

  var html = showFlash();
  html += '<section class="intro">' +
    "<h1>Grant Desk</h1>" +
    "<p>Follow a grant idea from intake to submission: the supervisor and leadership approve the idea, the Grant Manager develops it, leadership gives final approval, and it goes to the right office to submit. Every deadline counts back from the sponsor's due date.</p>" +
    '<p class="hint"><strong>Try it:</strong> use <em>View as</em> at the top to step into any role. Each role sees what\'s waiting for them and can act on it. Everything saves in your browser; <em>Reset demo</em> starts over.</p>' +
    '<p class="small muted">The demo runs on a set date, ' + esc(prettyDay(todayText())) + ", so the sample proposals tell the same story whenever you open it.</p>" +
    "</section>";

  // Escalation banners for this person
  banners.forEach(function (b) {
    html += '<div class="banner" role="alert"><strong>Escalation.</strong> ' + esc(b.text.replace("Escalation: ", "")) +
      ' <a href="#proposal/' + esc(b.id) + '">Open ' + esc(b.id) + "</a></div>";
  });

  // Waiting for you
  var mePerson = findPerson(S(), me);
  html += '<section class="card"><h2>Waiting for you <span class="muted">· ' +
    esc(mePerson ? mePerson.name + ", " + roleLabel(S(), mePerson.role) : "nobody selected") + "</span></h2>";
  if (waiting.length) {
    html += proposalTable(waiting, "Proposals waiting for you");
  } else {
    html += '<p class="muted">Nothing is waiting for you right now. Try another role in <em>View as</em>.</p>';
  }
  html += "</section>";

  if (mine.length) {
    html += '<section class="card"><h2>Your proposals</h2>' + proposalTable(mine, "Proposals you submitted or lead") + "</section>";
  }

  // Pipeline: one button per status, with counts. Click to filter.
  html += '<section class="card"><h2>All proposals</h2>';
  html += '<div class="pipeline" role="group" aria-label="Filter by status">';
  html += '<button type="button" class="chip" data-action="filter" data-status="" aria-pressed="' + (statusFilter === "") + '">All <span>' + state.proposals.length + "</span></button>";
  STATUS_ORDER.forEach(function (s) {
    var count = state.proposals.filter(function (p) { return p.status === s; }).length;
    html += '<button type="button" class="chip" data-action="filter" data-status="' + s + '" aria-pressed="' + (statusFilter === s) + '">' +
      esc(statusName(S(), s)) + " <span>" + count + "</span></button>";
  });
  html += "</div>";
  var shown = state.proposals.filter(function (p) { return !statusFilter || p.status === statusFilter; });
  html += shown.length ? proposalTable(shown, "All proposals") : '<p class="muted">No proposals in this status.</p>';
  html += "</section>";
  return html;
}

function proposalTable(list, caption) {
  var rows = list.map(function (p) {
    return "<tr>" +
      '<td><a href="#proposal/' + esc(p.id) + '"><strong>' + esc(p.id) + "</strong> " + esc(p.intake.opportunity) + "</a></td>" +
      "<td>" + esc(p.intake.funderName) + '<br><span class="muted small">' + esc(laneName(p)) + "</span></td>" +
      "<td>" + statusBadge(p) + (p.returned ? ' <span class="flag flag-risk">Returned</span>' : "") + "</td>" +
      '<td class="small">' + esc(currentStepText(p, S())) + "</td>" +
      "<td>" + esc(prettyDay(p.intake.sponsorDeadline)) + "</td>" +
      "<td>" + flagBadges(p) + "</td>" +
      "</tr>";
  }).join("");
  return '<div class="table-wrap"><table><caption class="sr-only">' + esc(caption) + "</caption>" +
    "<thead><tr><th>Proposal</th><th>Funder</th><th>Status</th><th>Current step</th><th>Sponsor deadline</th><th>Flag</th></tr></thead>" +
    "<tbody>" + rows + "</tbody></table></div>";
}

/* =====================================================================
   PROPOSAL DETAIL
   ===================================================================== */

var ACTION_LABELS = {
  go: "Go: let it proceed", noGo: "No-go: don't pursue", approve: "Approve",
  "return": "Return to the Grant Manager", decline: "Decline", resubmit: "Resubmit to the reviewer",
  sendToGate2: "Send draft to the Dean (opens Gate 2)", signIpfChair: "Sign IPF (Chair line)",
  signIpfDean: "Sign IPF (Dean line)"
};

function actionLabel(action, p) {
  var role = viewerRole();
  if (action === "approve" && role === "assocDean" && (p.status === "gate1" || p.status === "gate2")) return "Approve on behalf of the Dean";
  if (action === "submit") return role === "gm" ? "Mark as submitted" : "Submit to the funder";
  return ACTION_LABELS[action] || action;
}

function renderProposal(id) {
  var p = findProposal(id);
  if (!p) return '<p>That proposal wasn\'t found. <a href="#dashboard">Back to the dashboard</a></p>';
  var me = viewerId();
  var f = flagsFor(p, S());
  var html = showFlash();

  html += '<p><a href="#dashboard">← Back to the dashboard</a></p>';
  html += '<section class="card proposal-head">' +
    '<p class="muted small">' + esc(p.id) + " · " + esc(laneName(p)) + "</p>" +
    "<h1>" + esc(p.intake.opportunity) + "</h1>" +
    '<p class="head-line">' + statusBadge(p) + " " + flagBadges(p) + "</p>" +
    '<dl class="facts">' +
    "<div><dt>Funder</dt><dd>" + esc(p.intake.funderName) + " (" + esc(p.intake.funderType) + ")</dd></div>" +
    "<div><dt>Sponsor deadline</dt><dd>" + esc(prettyDay(p.intake.sponsorDeadline)) + "</dd></div>" +
    "<div><dt>Current step</dt><dd>" + esc(currentStepText(p, S())) + "</dd></div>" +
    "<div><dt>PI</dt><dd>" + esc(p.intake.piName) + "</dd></div>" +
    "</dl>";
  if (f.reasons.length) {
    html += '<ul class="reasons">' + f.reasons.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + "</ul>";
  }
  html += "</section>";

  if (p.returned) {
    var lastReturn = p.notes.filter(function (n) { return n.kind === "Return"; }).slice(-1)[0];
    html += '<div class="banner banner-info"><strong>Returned for updates</strong> by ' + esc(personLabel(p.returned.by)) +
      (lastReturn ? ': “' + esc(lastReturn.text) + "”" : "") + "</div>";
  }

  html += renderActionPanel(p, me);
  html += renderMilestones(p);
  if (laneOf(p) === "spo") html += renderBudgetPackage(p);
  html += renderChecklist(p, me);
  html += renderHistory(p);
  html += renderPacket(p, me);
  html += renderIntakeSummary(p);
  return html;
}

function renderActionPanel(p, me) {
  var actions = availableActions(p, me, S());
  var html = '<section class="card action-panel" aria-labelledby="actionsTitle"><h2 id="actionsTitle">What you can do</h2>';

  if (actions.length) {
    var needsNotes = actions.some(function (a) { return a === "return" || a === "decline" || a === "noGo" || a === "go"; });
    if (needsNotes) {
      html += '<label for="actionNotes">Notes <span class="muted">(required to return or decline)</span></label>' +
        '<textarea id="actionNotes" rows="3"></textarea>';
    }
    html += '<div class="buttons">' + actions.map(function (a) {
      var kind = (a === "return" || a === "decline" || a === "noGo") ? "secondary" : "primary";
      return '<button type="button" class="btn btn-' + kind + '" data-action="act" data-act="' + a + '" data-id="' + esc(p.id) + '">' + esc(actionLabel(a, p)) + "</button>";
    }).join("") + "</div>";
    html += '<p id="actionError" class="error" role="alert"></p>';
  } else {
    html += '<p class="muted">Nothing for you to do here as ' + esc(personLabel(me)) + ".</p>";
  }

  // Who else can act right now? One click switches "View as" to them.
  var actors = S().people.filter(function (person) { return person.id !== me && isWaitingFor(p, person.id, S()); });
  if (actors.length && !isClosed(p)) {
    html += '<p class="small">Who can act now: ' + actors.map(function (person) {
      return '<button type="button" class="linklike" data-action="switchView" data-person="' + esc(person.id) + '">View as ' +
        esc(person.name) + " (" + esc(roleLabel(S(), person.role)) + ")</button>";
    }).join(", ") + "</p>";
  }
  html += "</section>";
  return html;
}

var STATE_TEXT = { done: "Done", late: "Past due", atRisk: "Due soon", upcoming: "Not done", closed: "Closed", lateIntake: "Came in late" };

function renderMilestones(p) {
  var rows = milestones(p, S()).map(function (m) {
    var due = prettyDay(m.due) + (m.time ? ", " + m.time : "");
    var extra = [m.note, m.moved].filter(Boolean).map(esc).join("<br>");
    var when = m.key === "intake" ? '<br><span class="small muted">Received ' + esc(prettyDay(p.intakeDate)) + "</span>" : "";
    return "<tr><td>" + esc(m.label) + (extra ? '<br><span class="small muted">' + extra + "</span>" : "") + "</td>" +
      "<td>" + esc(due) + when + "</td>" +
      '<td><span class="state state-' + m.state + '">' + STATE_TEXT[m.state] + "</span></td></tr>";
  }).join("");
  return '<section class="card"><h2>Milestones</h2>' +
    '<p class="small muted">Calculated back from the sponsor deadline using the lead times in Settings. Weekends and holidays move dates earlier.</p>' +
    '<div class="table-wrap"><table><caption class="sr-only">Milestones</caption><thead><tr><th>Milestone</th><th>Due</th><th>Status</th></tr></thead><tbody>' +
    rows + "</tbody></table></div></section>";
}

function renderBudgetPackage(p) {
  var friday = fridayOut(p.intake.sponsorDeadline, S().leadTimes.spo.budgetPackageFridayWeeks, S().holidays);
  function line(label, info) {
    return "<li>" + (info ? "✔ " : "✘ ") + esc(label) + ": " +
      (info ? "done by " + esc(personName(S(), info.by)) + ", " + esc(prettyStamp(info.at)) : "<strong>missing</strong>") + "</li>";
  }
  var red = isRed(p, S());
  return '<section class="card' + (red ? " card-red" : "") + '"><h2>Budget package</h2>' +
    "<p>Due " + esc(prettyDay(friday)) + ", 9:00 AM. The item moves to <em>" + esc(statusName(S(), "readySPO")) +
    "</em> automatically once Gate 2 is approved and all three are done.</p>" +
    '<ul class="plain">' +
    "<li>" + (p.gate2Approved ? "✔ Gate 2 approved" : "✘ Gate 2 not approved yet") + "</li>" +
    line("Budget justification (Grant Manager)", p.checks.budgetJustification) +
    line("IPF signed, Chair line (" + chairLineSigners(p, S()).map(function (id) { return personName(S(), id); }).join(" or ") + ")", p.ipf.chair) +
    line("IPF signed, Dean line", p.ipf.dean) +
    "</ul>" +
    (red ? '<p class="error"><strong>Red:</strong> the Friday 9:00 AM cutoff has passed with the package incomplete. It can\'t move to ' +
      esc(statusName(S(), "readySPO")) + " until it's done.</p>" : "") +
    "</section>";
}

function renderChecklist(p, me) {
  var items = [];
  if (laneOf(p) === "spo") {
    if (p.intake.match === "Yes" || p.intake.match === "Unsure") {
      ["matchChair", "matchDean", "matchAVP", "matchProvost"].forEach(function (k) { items.push(k); });
    }
    items.push("agencyAnnouncement", "responseForm", "budgetJustification");
  }
  var side = sideItemsFor(p);
  if (!items.length && !side.length) return "";

  function box(key, label, who, why) {
    var info = p.checks[key];
    var can = canToggleCheck(p, key, me, S());
    var id = "chk-" + key;
    return '<li class="check' + (who === "adv" && !info ? " amber" : "") + '"><input type="checkbox" id="' + id + '" data-action="toggleCheck" data-key="' + key +
      '" data-id="' + esc(p.id) + '"' + (info ? " checked" : "") + (can ? "" : " disabled") + '> <label for="' + id + '">' + esc(label) + "</label>" +
      (info ? ' <span class="small muted">✔ ' + esc(personName(S(), info.by)) + ", " + esc(prettyStamp(info.at)) + "</span>" :
        (can ? "" : ' <span class="small muted">(' + esc(roleLabel(S(), who)) + " checks this off)</span>")) +
      (why ? '<p class="why small">' + esc(why) + "</p>" : "") + "</li>";
  }

  var html = '<section class="card"><h2>Checklist</h2>';
  if (items.length) {
    html += '<ul class="plain">' + items.map(function (k) { return box(k, checkLabel(k), "gm"); }).join("") + "</ul>";
  }
  if (side.length) {
    html += '<h3>Advancement side items</h3><p class="small muted">These run alongside the approvals. They show amber until done but don\'t block anything.</p>' +
      '<ul class="plain">' + side.map(function (item) { return box(item.key, item.label, "adv", item.why); }).join("") + "</ul>";
  }
  return html + "</section>";
}

function renderHistory(p) {
  var log = p.log.slice().reverse().map(function (entry) {
    return '<li><span class="small muted">' + esc(prettyStamp(entry.at)) + "</span><br>" + esc(entry.text) + "</li>";
  }).join("");
  var notes = p.notes.slice().reverse().map(function (n) {
    return '<li><strong>' + esc(n.kind) + "</strong> at " + esc(n.step) + " by " + esc(personLabel(n.by)) +
      ' <span class="small muted">' + esc(prettyStamp(n.at)) + "</span><br>“" + esc(n.text) + "”</li>";
  }).join("");
  return '<section class="card"><h2>Approval history</h2><ol class="log" reversed>' + log + "</ol>" +
    (notes ? '<h3>Return, decline and no-go notes</h3><ul class="notes">' + notes + "</ul>" : "") + "</section>";
}

function renderPacket(p, me) {
  var pk = p.packet;
  var editable = canEditPacket(p, me, S());
  var html = '<section class="card"><h2>Development packet</h2>';

  if (editable) {
    if (p.gate2Approved && p.status !== "submitted") {
      html += '<p class="banner banner-info">Heads up: Gate 2 is approved. Changing a budget category or the indirect rate now resets the approval and sends the item back to Gate 2.</p>';
    }
    html += '<form id="packetForm" data-id="' + esc(p.id) + '">' +
      field("pk-team", "PI, co-PIs and team (one per line: Name — Role)", "textarea", pk.team.map(function (m) { return m.name + (m.role ? " — " + m.role : ""); }).join("\n")) +
      "<fieldset><legend>Budget by category ($)</legend><div class=\"grid\">" +
      BUDGET_CATEGORIES.map(function (c) { return field("pk-b-" + c[0], c[1], "number", pk.budget[c[0]]); }).join("") +
      "</div></fieldset>" +
      '<div class="grid">' + field("pk-indirectRate", "Indirect cost rate (%)", "number", pk.indirectRate) +
      field("pk-matchSource", "Match source", "text", pk.matchSource) +
      field("pk-matchAmount", "Match amount ($)", "number", pk.matchAmount) + "</div>" +
      field("pk-disbursementPlan", "Disbursement plan", "textarea", pk.disbursementPlan) +
      field("pk-narrative", "Program narrative", "textarea", pk.narrative) +
      '<div class="grid">' + field("pk-dataNeeds", "Data: needs", "textarea", pk.dataNeeds) +
      field("pk-dataBaseline", "Data: baseline", "textarea", pk.dataBaseline) +
      field("pk-dataMetrics", "Data: evaluation metrics", "textarea", pk.dataMetrics) + "</div>" +
      field("pk-timeline", "Timeline", "textarea", pk.timeline) +
      field("pk-attachments", "Attachments (file names, one per line)", "textarea", pk.attachments.join("\n")) +
      '<button type="submit" class="btn btn-primary">Save packet</button> <span id="packetMsg" role="status"></span>' +
      "</form>";
  } else {
    var total = BUDGET_CATEGORIES.reduce(function (sum, c) { return sum + (Number(pk.budget[c[0]]) || 0); }, 0);
    html += '<p class="small muted">The proposer and the Grant Manager can edit this. You\'re viewing it read-only.</p>' +
      '<dl class="facts">' +
      "<div><dt>Team</dt><dd>" + esc(teamText(pk.team)) + "</dd></div>" +
      "<div><dt>Budget total</dt><dd>" + money(total) + " (indirect rate " + esc(pk.indirectRate) + "%)</dd></div>" +
      "<div><dt>Budget by category</dt><dd>" + BUDGET_CATEGORIES.map(function (c) { return esc(c[1]) + " " + money(pk.budget[c[0]]); }).join(" · ") + "</dd></div>" +
      "<div><dt>Match</dt><dd>" + (pk.matchSource ? esc(pk.matchSource) + ", " + money(pk.matchAmount) : "None") + "</dd></div>" +
      "<div><dt>Disbursement plan</dt><dd>" + esc(pk.disbursementPlan) + "</dd></div>" +
      "<div><dt>Program narrative</dt><dd>" + esc(pk.narrative) + "</dd></div>" +
      "<div><dt>Data</dt><dd>Needs: " + esc(pk.dataNeeds) + "<br>Baseline: " + esc(pk.dataBaseline) + "<br>Metrics: " + esc(pk.dataMetrics) + "</dd></div>" +
      "<div><dt>Timeline</dt><dd>" + esc(pk.timeline) + "</dd></div>" +
      "<div><dt>Attachments</dt><dd>" + esc(pk.attachments.join(", ") || "None") + "</dd></div>" +
      "</dl>";
  }

  html += "<h3>Change log</h3>";
  if (p.changeLog.length) {
    html += '<div class="table-wrap"><table><caption class="sr-only">Packet change log</caption><thead><tr><th>When</th><th>Who</th><th>What</th><th>From</th><th>To</th></tr></thead><tbody>' +
      p.changeLog.slice().reverse().map(function (c) {
        return "<tr><td>" + esc(prettyStamp(c.at)) + "</td><td>" + esc(personName(S(), c.by)) + "</td><td>" + esc(c.field) +
          "</td><td>" + esc(c.from) + "</td><td>" + esc(c.to) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  } else {
    html += '<p class="muted small">No changes yet.</p>';
  }
  return html + "</section>";
}

// One labeled form field. type = "text", "number", "date", "url" or "textarea".
function field(id, label, type, value, extra) {
  extra = extra || "";
  if (type === "textarea") {
    return '<div class="field"><label for="' + id + '">' + esc(label) + '</label><textarea id="' + id + '" rows="3"' + extra + ">" + esc(value) + "</textarea></div>";
  }
  var step = type === "number" ? ' min="0" step="any"' : "";
  return '<div class="field"><label for="' + id + '">' + esc(label) + '</label><input id="' + id + '" type="' + type + '" value="' + esc(value) + '"' + step + extra + "></div>";
}

function renderIntakeSummary(p) {
  var i = p.intake;
  function yes(v) { return v ? "Yes" : "No"; }
  var rows = [
    ["Proposer", personName(S(), i.proposerId) + ", " + i.proposerRole + ", " + i.department],
    ["Supervisor / Department Chair", i.supervisorId ? personName(S(), i.supervisorId) : "None"],
    ["Proposed PI", i.piName],
    ["Guidelines", i.guidelinesLink],
    ["Estimated amount", money(i.amount)],
    ["Project idea", i.idea],
    ["Program served", i.program],
    ["Match required", i.match],
    ["Planning meeting availability", i.meetingTimes],
    ["Received", prettyDay(p.intakeDate)]
  ];
  if (laneOf(p) === "spo") {
    rows.push(["Limited submission", yes(i.limitedSubmission)], ["Corporate or foundation match", yes(i.corpMatch)],
      ["Letters from Advancement contacts", yes(i.advLetters)], ["Multi-funder package", yes(i.multiFunder)]);
  } else {
    rows.push(["New funder", yes(i.newFunder)], ["Portal registration needed", yes(i.portalRegistration)],
      ["Eligibility question", yes(i.eligibilityQuestion)], ["Needs information only Advancement holds", yes(i.advancementOnlyInfo)]);
  }
  if (i.leaderInitiated) rows.push(["Initiated by", i.leaderInitiated === "dean" ? "the Dean" : "the Associate Dean"]);
  return '<section class="card"><h2>Intake</h2><dl class="facts">' + rows.map(function (r) {
    return "<div><dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd></div>";
  }).join("") + "</dl></section>";
}

/* =====================================================================
   INTAKE FORM
   ===================================================================== */

function renderIntake() {
  var me = viewerId();
  var people = S().people;
  var supervisors = people.filter(function (x) { return x.role === "chair" || x.role === "assocDean" || x.role === "dean"; });
  var meP = findPerson(S(), me) || people[0];
  var leader = viewerRole() === "dean" || viewerRole() === "assocDean";

  function options(list, selected, blank) {
    return (blank ? '<option value="">' + esc(blank) + "</option>" : "") + list.map(function (x) {
      return '<option value="' + esc(x.id) + '"' + (x.id === selected ? " selected" : "") + ">" + esc(x.name) + "</option>";
    }).join("");
  }
  function check(id, label, lane) {
    return '<div class="field check"' + (lane ? ' data-lane="' + lane + '"' : "") + '><input type="checkbox" id="' + id + '"> <label for="' + id + '">' + esc(label) + "</label></div>";
  }

  return showFlash() + '<section class="card"><h1>New grant idea (intake)</h1>' +
    '<p class="muted">Fields marked * are required. Deadlines and routing are worked out automatically.</p>' +
    '<form id="intakeForm" novalidate>' +
    "<fieldset><legend>About you</legend><div class=\"grid\">" +
    '<div class="field"><label for="in-proposer">Proposer name *</label><select id="in-proposer">' + options(people, meP && meP.id) + "</select></div>" +
    field("in-role", "Role", "text", meP ? meP.title : "") +
    field("in-department", "Department", "text", meP ? meP.department : "") +
    '<div class="field"><label for="in-supervisor">Supervisor / Department Chair *</label><select id="in-supervisor">' + options(supervisors, "", "Choose…") + "</select></div>" +
    '<div class="field"><label for="in-pi">Proposed PI *</label><select id="in-pi">' + options(people, meP && meP.id) + "</select></div>" +
    "</div>" +
    (leader ? check("in-leader", "This is " + (viewerRole() === "dean" ? "Dean" : "Associate Dean") + "-initiated (skips the Supervisor step and Gate 1)") : "") +
    "</fieldset>" +
    "<fieldset><legend>The opportunity</legend><div class=\"grid\">" +
    field("in-opportunity", "Opportunity name *", "text", "") +
    '<div class="field"><label for="in-funder">Funder *</label><select id="in-funder"><option value="">Choose…</option>' +
    state.funders.map(function (f) { return '<option value="' + esc(f.id) + '">' + esc(f.name) + "</option>"; }).join("") +
    '<option value="__new">+ Add new funder…</option></select></div>' +
    '<div class="field" id="newFunderFields" hidden>' + field("in-newFunderName", "New funder name *", "text", "") +
    '<label for="in-newFunderType">New funder type *</label><select id="in-newFunderType">' +
    FUNDER_TYPES.map(function (t) { return "<option>" + t + "</option>"; }).join("") + "</select></div>" +
    '<div class="field"><span class="label">Funder type</span><p id="in-funderType" class="readout">Choose a funder</p></div>' +
    field("in-guidelines", "Guidelines link", "url", "") +
    field("in-deadline", "Sponsor deadline * (today is " + prettyDay(todayText()) + " in the demo)", "date", "") +
    field("in-amount", "Estimated amount ($)", "number", "") +
    "</div>" +
    field("in-idea", "Project idea (2–3 sentences)", "textarea", "") +
    field("in-program", "Program served", "text", "") +
    "</fieldset>" +
    "<fieldset><legend>Details that change deadlines and routing</legend>" +
    '<div class="field"><label for="in-match">Match required</label><select id="in-match"><option>No</option><option>Yes</option><option>Unsure</option></select>' +
    '<span class="small muted">Unsure counts as Yes.</span></div>' +
    check("in-limited", "Limited submission", "spo") +
    check("in-corpMatch", "Corporate or foundation match", "spo") +
    check("in-advLetters", "Letters from Advancement contacts", "spo") +
    check("in-multiFunder", "Multi-funder package", "spo") +
    check("in-newFunder", "New funder", "adv") +
    check("in-portal", "Portal registration needed", "adv") +
    check("in-eligibility", "Eligibility question", "adv") +
    check("in-advOnly", "Needs information only Advancement holds (funder relationship, portal access)", "adv") +
    '<p class="small muted" id="laneHint">Choose a funder to see the questions for its lane.</p>' +
    "</fieldset>" +
    field("in-meeting", "Available times for the planning meeting", "text", "") +
    '<p id="intakeError" class="error" role="alert"></p>' +
    '<button type="submit" class="btn btn-primary">Submit intake</button>' +
    "</form></section>";
}

// Show only the questions that apply to the chosen funder's lane.
function updateIntakeVisibility() {
  var select = $("#in-funder");
  if (!select) return;
  var type = "";
  $("#newFunderFields").hidden = select.value !== "__new";
  if (select.value === "__new") type = $("#in-newFunderType").value;
  else {
    var f = state.funders.filter(function (x) { return x.id === select.value; })[0];
    type = f ? f.type : "";
  }
  var lane = !type ? "" : (type === "Federal" || type === "State or local") ? "spo" : "adv";
  $("#in-funderType").textContent = type ? type + " → " + (lane === "spo" ? "Sponsored Programs lane" : "Advancement lane") : "Choose a funder";
  document.querySelectorAll("#intakeForm [data-lane]").forEach(function (el) { el.hidden = el.getAttribute("data-lane") !== lane; });
  $("#laneHint").hidden = !!lane;
}

function submitIntake() {
  function val(id) { var el = $("#" + id); return el ? el.value.trim() : ""; }
  function checked(id) { var el = $("#" + id); return !!(el && el.checked && !el.closest("[hidden]")); }
  var leader = checked("in-leader");
  var errors = [];

  // Funder: an existing one, or a new one that's added to the Funder list.
  var funderId = val("in-funder"), funder = null;
  if (funderId === "__new") {
    if (!val("in-newFunderName")) errors.push("the new funder's name");
  } else {
    funder = state.funders.filter(function (x) { return x.id === funderId; })[0];
    if (!funder) errors.push("a funder");
  }
  if (!val("in-opportunity")) errors.push("the opportunity name");
  if (!val("in-deadline")) errors.push("the sponsor deadline");
  if (!leader && !val("in-supervisor")) errors.push("a Supervisor / Department Chair");

  if (errors.length) {
    $("#intakeError").textContent = "Please add " + errors.join(", ") + ".";
    return;
  }
  if (funderId === "__new") {
    funder = { id: "f" + Date.now(), name: val("in-newFunderName"), type: val("in-newFunderType") };
    state.funders.push(funder);
  }

  var pi = findPerson(S(), val("in-pi"));
  var intake = {
    proposerId: val("in-proposer"), proposerRole: val("in-role"), department: val("in-department"),
    supervisorId: leader ? "" : val("in-supervisor"), piId: val("in-pi"), piName: pi ? pi.name : "",
    opportunity: val("in-opportunity"), funderId: funder.id, funderName: funder.name, funderType: funder.type,
    guidelinesLink: val("in-guidelines"), sponsorDeadline: val("in-deadline"), amount: Number(val("in-amount")) || 0,
    idea: val("in-idea"), program: val("in-program"), match: val("in-match"),
    limitedSubmission: checked("in-limited"), corpMatch: checked("in-corpMatch"), advLetters: checked("in-advLetters"),
    multiFunder: checked("in-multiFunder"), newFunder: checked("in-newFunder"), portalRegistration: checked("in-portal"),
    eligibilityQuestion: checked("in-eligibility"), advancementOnlyInfo: checked("in-advOnly"),
    leaderInitiated: leader ? viewerRole() : "", meetingTimes: val("in-meeting")
  };
  var id = "P" + state.nextId;
  state.nextId++;
  var p = createProposal(id, intake, S());
  state.proposals.push(p);
  save();
  flash = { kind: "ok", text: "Intake submitted as " + id + ". It's now at: " + statusName(S(), p.status) + "." };
  location.hash = "#proposal/" + id;
}

/* =====================================================================
   FUNDER LIST
   ===================================================================== */

function renderFunders() {
  return showFlash() + '<section class="card"><h1>Funders</h1>' +
    '<p class="muted">The funder type decides the lane: Federal and State or local go through Sponsored Programs; Corporate and Foundation go through Advancement.</p>' +
    '<div class="table-wrap"><table><caption class="sr-only">Funders</caption><thead><tr><th>Funder</th><th>Type</th><th>Lane</th></tr></thead><tbody>' +
    state.funders.map(function (f) {
      var spo = f.type === "Federal" || f.type === "State or local";
      return "<tr><td>" + esc(f.name) + "</td><td>" + esc(f.type) + "</td><td>" + (spo ? "Sponsored Programs" : "Advancement") + "</td></tr>";
    }).join("") + "</tbody></table></div>" +
    '<h2>Add a funder</h2><form id="funderForm" class="grid">' +
    field("fu-name", "Funder name", "text", "") +
    '<div class="field"><label for="fu-type">Type</label><select id="fu-type">' + FUNDER_TYPES.map(function (t) { return "<option>" + t + "</option>"; }).join("") + "</select></div>" +
    '<div class="field"><button type="submit" class="btn btn-primary">Add funder</button></div>' +
    '<p id="funderError" class="error" role="alert"></p></form></section>';
}

/* =====================================================================
   SETTINGS
   ===================================================================== */

var LEAD_TIME_FIELDS = [
  ["spo", "intakeWeeks", "Intake on time (weeks out)"],
  ["spo", "intakeWeeksTriggered", "Intake on time with a match or limited submission (weeks out)"],
  ["spo", "matchRequestWeeks", "Match request (weeks out)"],
  ["spo", "draftToDeanWeeks", "Draft to the Dean / Gate 2 opens (weeks out)"],
  ["spo", "agencyAnnouncementWeeks", "Agency announcement to Sponsored Programs (weeks out)"],
  ["spo", "responseFormBusinessDays", "Faculty Proposal Submission Response Form (business days out)"],
  ["spo", "budgetPackageFridayWeeks", "Gate 2 approval and budget package (the Friday, this many weeks out, 9:00 AM)"],
  ["spo", "finalToSPOBusinessDays", "Final proposal to Sponsored Programs (business days out)"],
  ["adv", "intakeWeeks", "Intake on time (weeks out)"],
  ["adv", "intakeWeeksTriggered", "Intake on time with a new funder, portal registration or eligibility question (weeks out)"],
  ["adv", "draftToDeanWeeks", "Draft to the Dean / Gate 2 opens (weeks out)"],
  ["adv", "gate2Weeks", "Gate 2 approval due (weeks out)"],
  ["adv", "finalToAdvWeeks", "Final to Advancement / Notify Advancement (weeks out)"],
  ["escalation", "gmBusinessDays", "Grant Manager escalation banner (business days before Gate 2 is due)"],
  ["escalation", "adBusinessDays", "Associate Dean escalation banner (business days before Gate 2 is due)"]
];

function renderSettings() {
  if (!settingsDraft) settingsDraft = JSON.parse(JSON.stringify(S()));
  var d = settingsDraft;

  function leadGroup(group, title) {
    return "<fieldset><legend>" + title + '</legend><div class="grid">' + LEAD_TIME_FIELDS.filter(function (x) { return x[0] === group; }).map(function (x) {
      return field("lt-" + x[0] + "-" + x[1], x[2], "number", d.leadTimes[x[0]][x[1]]);
    }).join("") + "</div></fieldset>";
  }

  return showFlash() + '<section class="card"><h1>Settings</h1>' +
    '<p class="muted">Enter your own office names, people and deadline rules. Saving recalculates every proposal\'s milestone dates. The special-case routing rules stay fixed.</p>' +
    '<form id="settingsForm">' +

    "<fieldset><legend>Office and role names</legend><div class=\"grid\">" +
    field("st-college", "College or unit name", "text", d.collegeName) +
    ROLE_ORDER.map(function (r) { return field("st-role-" + r, "Label for: " + r, "text", d.roleLabels[r]); }).join("") +
    "</div></fieldset>" +

    "<fieldset><legend>Step names</legend><div class=\"grid\">" +
    STATUS_ORDER.map(function (s) { return field("st-step-" + s, "Step: " + s, "text", d.stepNames[s]); }).join("") +
    "</div></fieldset>" +

    "<fieldset><legend>People in each role</legend>" +
    '<p class="small muted">Several people can share a role (for example, three department chairs).</p>' +
    '<div class="table-wrap"><table><caption class="sr-only">People</caption><thead><tr><th>Name</th><th>Role</th><th>Title</th><th>Department</th><th><span class="sr-only">Remove</span></th></tr></thead><tbody>' +
    d.people.map(function (person, i) {
      return "<tr>" +
        '<td><input aria-label="Name" id="pp-name-' + i + '" value="' + esc(person.name) + '"></td>' +
        '<td><select aria-label="Role" id="pp-role-' + i + '">' + ROLE_ORDER.map(function (r) {
          return '<option value="' + r + '"' + (r === person.role ? " selected" : "") + ">" + esc(d.roleLabels[r]) + "</option>";
        }).join("") + "</select></td>" +
        '<td><input aria-label="Title" id="pp-title-' + i + '" value="' + esc(person.title) + '"></td>' +
        '<td><input aria-label="Department" id="pp-dept-' + i + '" value="' + esc(person.department) + '"></td>' +
        '<td><button type="button" class="btn btn-small" data-action="removePerson" data-index="' + i + '">Remove</button></td></tr>';
    }).join("") + "</tbody></table></div>" +
    '<button type="button" class="btn btn-small" data-action="addPerson">+ Add person</button></fieldset>' +

    "<fieldset><legend>Holiday calendar</legend>" +
    '<p class="small muted">Milestones that land on a holiday move to the previous working day, and holiday days don\'t count as business days.</p>' +
    '<div class="table-wrap"><table><caption class="sr-only">Holidays</caption><thead><tr><th>Name</th><th>First day</th><th>Last day</th><th><span class="sr-only">Remove</span></th></tr></thead><tbody>' +
    d.holidays.map(function (h, i) {
      return '<tr><td><input aria-label="Holiday name" id="hd-name-' + i + '" value="' + esc(h.name) + '"></td>' +
        '<td><input type="date" aria-label="First day" id="hd-start-' + i + '" value="' + esc(h.start) + '"></td>' +
        '<td><input type="date" aria-label="Last day" id="hd-end-' + i + '" value="' + esc(h.end) + '"></td>' +
        '<td><button type="button" class="btn btn-small" data-action="removeHoliday" data-index="' + i + '">Remove</button></td></tr>';
    }).join("") + "</tbody></table></div>" +
    '<button type="button" class="btn btn-small" data-action="addHoliday">+ Add holiday</button></fieldset>' +

    leadGroup("spo", "Lead times: Sponsored Programs lane (Federal, State or local)") +
    leadGroup("adv", "Lead times: Advancement lane (Corporate, Foundation)") +
    leadGroup("escalation", "Escalation") +
    "<fieldset><legend>Flags</legend>" + field("lt-atRisk", "At-risk: a milestone not done and due within this many business days", "number", d.leadTimes.atRiskBusinessDays) + "</fieldset>" +

    '<p id="settingsError" class="error" role="alert"></p>' +
    '<button type="submit" class="btn btn-primary">Save settings</button>' +
    "</form></section>";
}

// Copy what's typed on the Settings screen into the working copy.
function readSettingsForm() {
  var d = settingsDraft;
  function v(id) { var el = $("#" + id); return el ? el.value.trim() : ""; }
  d.collegeName = v("st-college");
  ROLE_ORDER.forEach(function (r) { d.roleLabels[r] = v("st-role-" + r) || d.roleLabels[r]; });
  STATUS_ORDER.forEach(function (s) { d.stepNames[s] = v("st-step-" + s) || d.stepNames[s]; });
  d.people.forEach(function (person, i) {
    person.name = v("pp-name-" + i); person.role = v("pp-role-" + i);
    person.title = v("pp-title-" + i); person.department = v("pp-dept-" + i);
  });
  d.holidays.forEach(function (h, i) {
    h.name = v("hd-name-" + i); h.start = v("hd-start-" + i); h.end = v("hd-end-" + i);
  });
  var problems = [];
  LEAD_TIME_FIELDS.forEach(function (x) {
    var n = Number(v("lt-" + x[0] + "-" + x[1]));
    if (v("lt-" + x[0] + "-" + x[1]) === "" || isNaN(n) || n < 0 || Math.floor(n) !== n) problems.push(x[2]);
    else d.leadTimes[x[0]][x[1]] = n;
  });
  var atRisk = Number(v("lt-atRisk"));
  if (isNaN(atRisk) || atRisk < 0 || Math.floor(atRisk) !== atRisk) problems.push("At-risk days");
  else d.leadTimes.atRiskBusinessDays = atRisk;
  return problems;
}

function saveSettings() {
  var problems = readSettingsForm();
  var d = settingsDraft;
  d.people.forEach(function (person) { if (!person.name) problems.push("a person's name"); });
  d.holidays.forEach(function (h) {
    if (!h.name || !h.start || !h.end) problems.push("a holiday's name and dates");
    else if (h.end < h.start) problems.push(h.name + " (last day is before first day)");
  });
  if (problems.length) {
    $("#settingsError").textContent = "Please fix: " + problems.join("; ") + ". Lead times must be whole numbers of 0 or more.";
    return;
  }
  state.settings = d;
  settingsDraft = null;
  // If the person you're viewing as was removed, pick someone else in that role.
  var stillThere = findPerson(S(), viewerId());
  if (!stillThere || stillThere.role !== viewerRole()) {
    var first = peopleWithRole(S(), viewerRole())[0];
    state.viewer.personId = first ? first.id : "";
  }
  save();
  flash = { kind: "ok", text: "Settings saved. Milestone dates on every proposal have been recalculated." };
  render();
}

/* =====================================================================
   EVENTS — one listener for clicks, one for form submits
   ===================================================================== */

document.addEventListener("click", function (e) {
  var btn = e.target.closest("[data-action]");
  if (!btn) return;
  var action = btn.getAttribute("data-action");

  if (action === "filter") {
    statusFilter = btn.getAttribute("data-status");
    render();
  } else if (action === "switchView") {
    var person = findPerson(S(), btn.getAttribute("data-person"));
    if (person) {
      flash = { kind: "ok", text: "Now viewing as " + person.name + " (" + roleLabel(S(), person.role) + ")." };
      setViewer(person.role, person.id);
    }
  } else if (action === "act") {
    var p = findProposal(btn.getAttribute("data-id"));
    var notesEl = $("#actionNotes");
    var result = doAction(p, btn.getAttribute("data-act"), viewerId(), S(), notesEl ? notesEl.value : "");
    if (!result.ok) {
      // Show the error; nothing was changed or saved.
      $("#actionError").textContent = result.error;
      if (notesEl) notesEl.focus();
      return;
    }
    save();
    flash = { kind: "ok", text: "Done. " + p.id + " is now at: " + statusName(S(), p.status) +
      (p.returned ? " (returned to the Grant Manager for updates)." : ".") };
    render();
  } else if (action === "toggleCheck") {
    var p2 = findProposal(btn.getAttribute("data-id"));
    var r = toggleCheck(p2, btn.getAttribute("data-key"), viewerId(), S());
    if (r.ok) { save(); render(); }
  } else if (action === "addPerson" || action === "removePerson" || action === "addHoliday" || action === "removeHoliday") {
    readSettingsForm();
    var i = Number(btn.getAttribute("data-index"));
    if (action === "addPerson") settingsDraft.people.push({ id: "p" + Date.now(), name: "New person", role: "proposer", title: "", department: "" });
    if (action === "removePerson") settingsDraft.people.splice(i, 1);
    if (action === "addHoliday") { var t = todayText(); settingsDraft.holidays.push({ id: "h" + Date.now(), name: "New holiday", start: t, end: t }); }
    if (action === "removeHoliday") settingsDraft.holidays.splice(i, 1);
    $("#main").innerHTML = renderSettings();
  }
});

document.addEventListener("submit", function (e) {
  e.preventDefault();
  var form = e.target;

  if (form.id === "intakeForm") submitIntake();

  else if (form.id === "packetForm") {
    var p = findProposal(form.getAttribute("data-id"));
    function v(id) { return $("#" + id).value; }
    var newPacket = {
      team: v("pk-team").split("\n").map(function (line) { return line.trim(); }).filter(Boolean).map(function (line) {
        var parts = line.split(/\s+[—-]\s+/);
        return { name: parts[0].trim(), role: (parts[1] || "").trim() };
      }),
      budget: {},
      indirectRate: Number(v("pk-indirectRate")) || 0,
      matchSource: v("pk-matchSource").trim(), matchAmount: Number(v("pk-matchAmount")) || 0,
      disbursementPlan: v("pk-disbursementPlan").trim(), narrative: v("pk-narrative").trim(),
      dataNeeds: v("pk-dataNeeds").trim(), dataBaseline: v("pk-dataBaseline").trim(), dataMetrics: v("pk-dataMetrics").trim(),
      timeline: v("pk-timeline").trim(),
      attachments: v("pk-attachments").split("\n").map(function (x) { return x.trim(); }).filter(Boolean)
    };
    BUDGET_CATEGORIES.forEach(function (c) { newPacket.budget[c[0]] = Number(v("pk-b-" + c[0])) || 0; });
    var result = editPacket(p, newPacket, viewerId(), S());
    if (!result.ok) { $("#packetMsg").textContent = result.error; return; }
    if (!result.changes) { $("#packetMsg").textContent = "No changes to save."; return; }
    save();
    flash = { kind: result.reset ? "warn" : "ok", text: "Saved " + result.changes + " change" + (result.changes > 1 ? "s" : "") + "." +
      (result.reset ? " The budget changed after Gate 2 approval, so the approval was reset, the item went back to Gate 2, and the Dean's IPF signature was cleared." : "") };
    render();
  }

  else if (form.id === "funderForm") {
    var name = $("#fu-name").value.trim();
    if (!name) { $("#funderError").textContent = "Please enter the funder's name."; return; }
    state.funders.push({ id: "f" + Date.now(), name: name, type: $("#fu-type").value });
    save();
    flash = { kind: "ok", text: "Added " + name + "." };
    render();
  }

  else if (form.id === "settingsForm") saveSettings();
});

// Intake form: keep the lane questions and proposer details in step.
document.addEventListener("change", function (e) {
  if (e.target.id === "in-funder" || e.target.id === "in-newFunderType") updateIntakeVisibility();
  if (e.target.id === "in-proposer") {
    var person = findPerson(S(), e.target.value);
    if (person) { $("#in-role").value = person.title || ""; $("#in-department").value = person.department || ""; }
  }
  if (e.target.id === "viewRole") setViewer(e.target.value, "");
  if (e.target.id === "viewPerson") setViewer(viewerRole(), e.target.value);
});

/* ---------- Reset demo (with an on-screen "Are you sure?") --------- */

$("#resetBtn").addEventListener("click", function () {
  $("#resetConfirm").hidden = false;
  $("#resetYes").focus();
});
$("#resetNo").addEventListener("click", function () {
  $("#resetConfirm").hidden = true;
  $("#resetBtn").focus();
});
$("#resetYes").addEventListener("click", function () {
  state = buildSampleState();
  save();
  statusFilter = "";
  settingsDraft = null;
  $("#resetConfirm").hidden = true;
  flash = { kind: "ok", text: "The demo was reset to the sample data and default Settings." };
  if (location.hash === "#dashboard") render(); else location.hash = "#dashboard";
});

window.addEventListener("hashchange", function () {
  render();
  $("#main").focus();
});

render();
