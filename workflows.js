const BACKUP_DATE_KEY = "aideplanning_last_backup";
const BACKUP_SNOOZE_KEY = "aideplanning_backup_snoozed_until";
let editingVisitDate = null;
let showArchivedPeople = false;
let automaticVisitStatus = false;

function setVisitNotice(id, message) {
  const notice = $(id);
  notice.textContent = message;
  notice.hidden = !message;
}

function statusLabel(visit) {
  return VISIT_STATUS[visit.status] || VISIT_STATUS.done;
}

function statusBadge(visit) {
  return `<span class="visit-status" data-status="${visit.status}">${statusLabel(visit)}</span>`;
}

function setVisitFields(visit, date, edit) {
  editingVisitId = edit ? visit.id : null;
  editingVisitDate = edit ? date : null;
  automaticVisitStatus = !visit;
  $("visitDialogTitle").textContent = edit ? "Modifier l’intervention" : visit ? "Dupliquer l’intervention" : "Ajouter une intervention";
  $("visitDate").value = date;
  $("visitStatus").value = edit ? visit.status : "planned";
  $("visitStart").value = visit?.start || "08:00";
  $("visitEnd").value = visit?.end || "09:00";
  const travelMinutes = parseTime(visit?.travel);
  $("visitTravel").value = travelMinutes ? String(travelMinutes) : "";
  $("visitDistance").value = edit && visit.distanceKm != null ? String(visit.distanceKm).replace(".", ",") : "";
  $("visitNote").value = visit?.note || "";
  const tasks = visit?.tasks || [];
  $("visitTasks").value = tasks.map(task => task.label).join("\n");
  $("visitTaskCount").textContent = tasks.length ? `(${tasks.length})` : "";
  $("visitTaskFields").open = false;
  $("visitOutcome").value = edit ? visit.outcome || "" : "";
  $("repeatVisit").checked = false;
  $("repeatUntil").value = "";
  $("editVisitActions").hidden = !edit;
  const following = edit ? seriesFollowers(visit, date) : [];
  $("seriesFields").hidden = !following.length;
  $("seriesSingle").checked = true;
  $("seriesFollowing").checked = false;
  $("seriesScopeHint").textContent = `${visitCount(following.length)} après celle-ci. La date, le bénéficiaire et les horaires peuvent être modifiés ensemble.`;
  updateVisitPersonButton(visit?.personId || "");
  setVisitNotice("visitError", "");
  refreshVisitDraft();
}

function openVisit(id = null) {
  const date = dateKey(selectedDate);
  const visit = (db.visits[date] || []).find(entry => entry.id === id);
  setVisitFields(visit, date, Boolean(visit));
  $("visitDialog").showModal();
}

function visitDraft() {
  const previous = db.visits[editingVisitDate]?.find(visit => visit.id === editingVisitId);
  return {
    personId: $("visitPerson").value,
    start: $("visitStart").value,
    end: $("visitEnd").value,
    travel: parseTravelMinutes($("visitTravel").value, previous?.travel),
    distanceKm: parseVisitDistance($("visitDistance").value),
    note: $("visitNote").value.trim(),
    status: $("visitStatus").value
  };
}

function visitIsoLabel(date, options) {
  return new Date(date + "T12:00:00").toLocaleDateString("fr-FR", options);
}

function visitDraftConflictCount(date, draft, sourceDate = editingVisitDate, sourceId = editingVisitId) {
  const current = { ...db.visits };
  if (sourceDate) current[sourceDate] = (current[sourceDate] || []).filter(visit => visit.id !== sourceId);
  const candidate = { ...draft };
  current[date] = [...(current[date] || []), candidate];
  return conflictsOnDate(current, date).filter(([a, b]) => a.visit === candidate || b.visit === candidate).length;
}

function refreshVisitDraft() {
  const date = $("visitDate").value;
  const draft = visitDraft();
  const validDate = isPlanningDate(date);
  const validTimes = isTime(draft.start) && isTime(draft.end) && duration(draft.start, draft.end) > 0;
  if (automaticVisitStatus && validDate && validTimes) {
    draft.status = hasVisitEnded(date, draft) ? "done" : "planned";
    $("visitStatus").value = draft.status;
  }
  $("visitOutcomeField").hidden = draft.status !== "done";
  $("visitDialogDate").textContent = validDate ? fullDay(new Date(date + "T12:00:00")) : "Intervention";
  const canRepeat = !editingVisitId && draft.status !== "cancelled";
  const repeats = canRepeat && $("repeatVisit").checked;
  $("recurrenceFields").hidden = !canRepeat;
  $("repeatDetails").hidden = !repeats;
  $("repeatUntil").required = repeats;
  $("repeatUntil").min = validDate ? date : "";
  if (repeats) {
    const until = $("repeatUntil").value;
    const extra = validDate && isPlanningDate(until) ? Math.floor((dayTime(until) - dayTime(date)) / (7 * DAY_MS)) : 0;
    $("repeatPreview").textContent = extra > 0
      ? `${visitCount(extra + 1)} au total. Les suivantes seront enregistrées comme prévues.`
      : "Choisissez une date qui inclut au moins une semaine de plus.";
  }
  const count = validDate && validTimes ? visitDraftConflictCount(date, draft) : 0;
  setVisitNotice("visitConflict", count ? `Cet horaire chevauche ${visitCount(count)}.` : "");
  return draft;
}

function removeVisitFromDay(visits, date, id) {
  const remaining = (visits[date] || []).filter(visit => visit.id !== id);
  if (remaining.length) visits[date] = remaining;
  else delete visits[date];
}

function sameVisitSlot(first, second) {
  return first.personId === second.personId && parseTime(first.start) === parseTime(second.start) &&
    parseTime(first.end) === parseTime(second.end);
}

function seriesFollowers(visit, date) {
  const now = new Date();
  if (!visit?.seriesId || visit.status !== "planned" || hasVisitEnded(date, visit, now)) return [];
  return Object.entries(db.visits).flatMap(([day, entries]) => day < date ? [] : entries
    .filter(entry => entry.id !== visit.id && entry.seriesId === visit.seriesId && entry.status === "planned" &&
      !hasVisitEnded(day, entry, now) && (day > date || parseTime(entry.start) > parseTime(visit.start)))
    .map(entry => ({ day, visit: entry })));
}

function buildVisitChanges(original, draft, dates) {
  const visits = { ...db.visits };
  if (original) removeVisitFromDay(visits, editingVisitDate, original.id);
  const inserted = [];
  let skipped = 0;
  for (const [index, day] of dates.entries()) {
    const status = index === 0 ? draft.status : "planned";
    const dayVisits = visits[day] || [];
    const alreadyExists = dayVisits.some(visit => visit.status !== "cancelled" && sameVisitSlot(visit, draft));
    const keepingOriginalSlot = original && day === editingVisitDate && sameVisitSlot(original, draft);
    if (status !== "cancelled" && alreadyExists && !keepingOriginalSlot) {
      skipped++;
      continue;
    }
    const visit = { ...original, ...draft, id: original?.id || uid("visit"), status };
    if (original?.seriesId && !keepingOriginalSlot) delete visit.seriesId;
    if (visit.distanceKm === null || index > 0) delete visit.distanceKm;
    if (index > 0) delete visit.outcome;
    visits[day] = [...dayVisits, visit];
    inserted.push({ day, visit });
  }
  if (inserted.length > 1) {
    const seriesId = uid("series");
    inserted.forEach(({ visit }) => { visit.seriesId = seriesId; });
  }
  return { visits, inserted, skipped };
}

function buildSeriesChanges(original, draft, date, followers) {
  const visits = { ...db.visits };
  const shift = dayTime(date) - dayTime(editingVisitDate);
  const sourceVisit = { ...original, ...draft };
  if (sourceVisit.distanceKm === null) delete sourceVisit.distanceKm;
  const changedFields = ["personId", "start", "end"].filter(field => original[field] !== draft[field]);
  const source = [{ day: editingVisitDate, visit: original }, ...followers];
  const inserted = source.map(({ day, visit }, index) => {
    const updated = index === 0 ? sourceVisit : { ...visit };
    if (index > 0) changedFields.forEach(field => { updated[field] = draft[field]; });
    removeVisitFromDay(visits, day, visit.id);
    return { day: dayKeyFromTime(dayTime(day) + shift), visit: updated };
  });
  for (const [index, { day, visit }] of inserted.entries()) {
    const dayVisits = visits[day] || [];
    if (!isPlanningDate(day) || !duration(visit.start, visit.end)) throw new Error("Vérifiez les dates et les horaires de la série.");
    const keepingSlot = day === source[index].day && sameVisitSlot(source[index].visit, visit);
    if (visit.status !== "cancelled" && !keepingSlot && dayVisits.some(entry => entry.status !== "cancelled" && sameVisitSlot(entry, visit))) {
      throw new Error(`Une visite identique existe déjà le ${visitIsoLabel(day, { day: "numeric", month: "long" })}.`);
    }
    visits[day] = [...dayVisits, visit];
  }
  return { visits, inserted, skipped: 0 };
}

function saveVisit(event) {
  event.preventDefault();
  const date = $("visitDate").value;
  const draft = refreshVisitDraft();
  const original = db.visits[editingVisitDate]?.find(visit => visit.id === editingVisitId);
  const beneficiary = person(draft.personId);
  const fail = message => setVisitNotice("visitError", message);
  if (editingVisitId && !original) return fail("Cette intervention a changé. Fermez et rouvrez sa fiche.");
  if (!beneficiary) return fail("Choisissez un bénéficiaire.");
  if (beneficiary.archived && original?.personId !== beneficiary.id) return fail("Réactivez ce bénéficiaire avant de créer une visite.");
  if (!isPlanningDate(date) || !isTime(draft.start) || !isTime(draft.end) || !duration(draft.start, draft.end)) {
    return fail("Vérifiez la date et les horaires de la visite.");
  }
  if (!draft.travel) return fail("Saisissez la durée du trajet en minutes entières, de 0 à 1 439.");
  if (Number.isNaN(draft.distanceKm)) return fail("Saisissez une distance positive ou nulle, avec au plus trois décimales (par ex. 12,5 km).");
  const labels = $("visitTasks").value.split(/\r?\n/).map(label => label.trim()).filter(Boolean);
  const previousTasks = new Map((original?.tasks || []).map(task => [task.label, task.done]));
  if (labels.length || original?.tasks) draft.tasks = labels.map(label => ({ label, done: previousTasks.get(label) || false }));
  if (new Set(labels).size !== labels.length) return fail("Chaque tâche doit avoir un intitulé différent.");
  if (draft.status === "done") {
    const outcome = $("visitOutcome").value.trim();
    if (outcome || original?.outcome) draft.outcome = outcome;
  }

  const repeats = !original && $("repeatVisit").checked && draft.status !== "cancelled";
  const last = $("repeatUntil").value;
  if (repeats && (!isPlanningDate(last) || dayTime(last) - dayTime(date) < 7 * DAY_MS)) {
    return fail("Sélectionnez une date de fin au moins une semaine après la première visite.");
  }
  const dates = repeats ? weeklyDates(date, last) : [date];
  const editSeries = original && $("seriesFollowing").checked && (date !== editingVisitDate || !sameVisitSlot(original, draft));
  const following = editSeries ? seriesFollowers(original, editingVisitDate) : [];
  let changes;
  try {
    changes = following.length ? buildSeriesChanges(original, draft, date, following) : buildVisitChanges(original, draft, dates);
    if (!changes.inserted.length) return fail(repeats ? "Les visites de cette série sont déjà présentes." : "Une visite est déjà enregistrée à ces horaires pour ce bénéficiaire.");
    storePlanning({ ...db, visits: changes.visits });
  }
  catch (error) { return fail(error.message); }

  const { visits, inserted, skipped } = changes;
  rememberRecentPerson(draft.personId);
  selectedDate = new Date(inserted[0].day + "T12:00:00");
  currentMonth = new Date(selectedDate);
  $("visitDialog").close();
  render();
  const conflicts = inserted.filter(({ day, visit }) => conflictsOnDate(visits, day).some(([a, b]) => a.visit === visit || b.visit === visit)).length;
  const saved = following.length ? `${visitCount(inserted.length)} mises à jour.`
    : repeats ? `${visitCount(inserted.length)} ajoutée${inserted.length > 1 ? "s" : ""}.` : "Intervention enregistrée.";
  const duplicates = skipped ? ` ${visitCount(skipped)} déjà présente${skipped > 1 ? "s" : ""}.` : "";
  const warnings = conflicts ? ` ${visitCount(conflicts)} avec chevauchement.` : "";
  toast(saved + duplicates + warnings);
}

function duplicateVisit() {
  const visit = db.visits[editingVisitDate]?.find(entry => entry.id === editingVisitId);
  if (!visit) return;
  const date = dateKey(addDays(new Date(editingVisitDate + "T12:00:00"), 7));
  setVisitFields(visit, date, false);
  $("visitDate").focus();
}

function moveVisitToTrash() {
  const date = editingVisitDate;
  const visit = db.visits[date]?.find(entry => entry.id === editingVisitId);
  if (!visit) return;
  const visits = { ...db.visits };
  removeVisitFromDay(visits, date, visit.id);
  try { storePlanning({ ...db, visits, trash: [{ date, visit }, ...db.trash] }); }
  catch (error) { return setVisitNotice("visitError", error.message); }
  $("visitDialog").close();
  render();
  toast("Intervention mise à la corbeille.", { label: "Annuler", run: () => restoreVisitFromTrash(visit.id) });
}

function renderTrash() {
  $("trashList").innerHTML = db.trash.map(({ date, visit }) => `
    <article class="trash-row">
      <div><strong>${esc(beneficiaryName(person(visit.personId)))}</strong><p>${visitIsoLabel(date, { day: "numeric", month: "long", year: "numeric" })} · ${visit.start}–${visit.end}</p></div>
      <button type="button" class="mini-button" data-restore-visit="${esc(visit.id)}">Restaurer</button>
    </article>`).join("") || '<p class="empty-state">La corbeille est vide.</p>';
}

function restoreVisitFromTrash(id) {
  const entry = db.trash.find(record => record.visit.id === id);
  if (!entry) return;
  const { date, visit } = entry;
  const visits = { ...db.visits, [date]: [...(db.visits[date] || []), visit] };
  try { storePlanning({ ...db, visits, trash: db.trash.filter(record => record !== entry) }); }
  catch (error) {
    if ($("trashDialog").open) setVisitNotice("trashMessage", error.message);
    else toast(error.message);
    return;
  }
  render();
  if ($("trashDialog").open) setVisitNotice("trashMessage", "Intervention restaurée.");
  else toast("Intervention restaurée.");
}

function toggleArchivePerson() {
  const entry = person(editingPersonId);
  if (!entry) return;
  const people = db.people.map(beneficiary => beneficiary === entry ? { ...entry, archived: !entry.archived } : beneficiary);
  try { storePlanning({ ...db, people }); }
  catch (error) { return setVisitNotice("personError", error.message); }
  $("personDialog").close();
  render();
  toast(entry.archived ? "Bénéficiaire réactivé." : "Bénéficiaire archivé. Ses visites restent dans l’historique.");
}

function renderBackupReminder() {
  const lastExport = Number(localStorage.getItem(BACKUP_DATE_KEY));
  const snoozed = Number(localStorage.getItem(BACKUP_SNOOZE_KEY));
  const now = new Date().getTime();
  const hasData = Boolean(db.people.length || Object.keys(db.visits).length || db.trash.length);
  $("backupReminder").hidden = !hasData || now < snoozed || (lastExport > 0 && now - lastExport < 30 * DAY_MS);
  $("backupStatusDot").hidden = $("backupReminder").hidden;
  $("backupReminderText").textContent = lastExport ? "Votre dernier export date de plus d’un mois." : "Gardez une copie de vos données en cas de changement de téléphone.";
  $("lastBackupText").textContent = lastExport ? `Dernier export JSON le ${new Date(lastExport).toLocaleDateString("fr-FR")}.` : "Date du dernier export JSON inconnue.";
}

function exportBackup() {
  download(JSON.stringify(db, null, 2), `aideplanning-sauvegarde-${dateKey(new Date())}.json`, "application/json");
  try { localStorage.setItem(BACKUP_DATE_KEY, String(new Date().getTime())); }
  catch { /* The file is independent of the reminder preference. */ }
  renderBackupReminder();
}

function renderMonthlyReport() {
  const personId = $("reportPerson").value;
  const month = monthVisits().filter(visit => !personId || visit.personId === personId);
  const visits = month.filter(visit => visit.status === "done").sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const pending = visitsToConfirm(month);
  setVisitNotice("reportPendingHint", pending.length ? `${visitCount(pending.length)} à confirmer dans les statistiques de ce mois.` : "");
  const totals = visitTotals(visits);
  const hideNames = $("reportHideNames").checked;
  const rows = visits.map(visit => `<tr>
    <td>${visitIsoLabel(visit.date, { day: "2-digit", month: "2-digit" })}</td>
    ${hideNames ? "" : `<td>${esc(beneficiaryName(person(visit.personId)))}</td>`}
    <td>${visit.start}–${visit.end}</td><td>${fmt(duration(visit.start, visit.end))}</td><td>${fmt(visitTravel(visit))}</td><td>${fmtDistance(visit.distanceKm)}</td>
  </tr>`).join("");
  const scope = personId ? (hideNames ? "Relevé individuel" : esc(beneficiaryName(person(personId)))) : "";
  $("reportDocument").innerHTML = `<header class="report-header"><strong>AidePlanning</strong><h2>Relevé des heures réalisées</h2><p>${monthLabel()}${scope ? " · " + scope : ""}</p></header>
    <dl class="report-totals"><div><dt>Visites réalisées</dt><dd>${totals.doneCount}</dd></div><div><dt>Travail</dt><dd>${fmt(totals.done)}</dd></div><div><dt>Trajets</dt><dd>${fmt(totals.travel)}</dd></div><div><dt>Distance saisie</dt><dd>${fmtDistance(totalDistanceKm(totals))}</dd></div></dl>
    ${rows ? `<div class="report-table-scroll" tabindex="0" role="region" aria-label="Détail des heures et des trajets"><table><thead><tr><th scope="col">Date</th>${hideNames ? "" : '<th scope="col">Bénéficiaire</th>'}<th scope="col">Horaires</th><th scope="col">Travail</th><th scope="col">Trajet</th><th scope="col">Distance</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="helper">Aucune intervention réalisée ce mois-ci.</p>'}`;
}

function pendingReviewInputs() {
  return Array.from($("pendingVisitsList").querySelectorAll('input[type="checkbox"]'));
}

function updatePendingSelection() {
  const inputs = pendingReviewInputs();
  const selected = inputs.filter(input => input.checked);
  const selectAll = $("selectPendingVisits");
  selectAll.checked = inputs.length > 0 && selected.length === inputs.length;
  selectAll.indeterminate = selected.length > 0 && selected.length < inputs.length;
  $("confirmPendingVisitsBtn").disabled = selected.length === 0;
  $("pendingSelectionSummary").textContent = selected.length
    ? `${visitCount(selected.length)} · ${fmt(selected.reduce((total, input) => total + Number(input.dataset.minutes), 0))}`
    : "Sélectionnez les visites effectuées.";
}

function openPendingReview() {
  const pending = visitsToConfirm(monthVisits()).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  if (!pending.length) return renderStats();
  $("pendingReviewMonth").textContent = monthLabel();
  $("pendingVisitsList").innerHTML = pending.map(visit => `
    <label class="pending-visit-row">
      <input type="checkbox" value="${esc(visit.id)}" data-minutes="${duration(visit.start, visit.end)}">
      <span><strong>${esc(beneficiaryName(person(visit.personId)))}</strong><small>${visitIsoLabel(visit.date, { weekday: "short", day: "numeric", month: "short" })} · ${visit.start}–${visit.end}</small></span>
      <span>${fmt(duration(visit.start, visit.end))}</span>
    </label>`).join("");
  setVisitNotice("pendingReviewError", "");
  updatePendingSelection();
  $("pendingVisitsDialog").showModal();
}

function confirmPendingVisits() {
  const selected = new Set(pendingReviewInputs().filter(input => input.checked).map(input => input.value));
  const confirmed = visitsToConfirm(monthVisits()).filter(visit => selected.has(visit.id));
  if (!confirmed.length) return setVisitNotice("pendingReviewError", "Sélectionnez au moins une visite à confirmer.");
  const visits = { ...db.visits };
  const ids = new Set(confirmed.map(visit => visit.id));
  for (const date of new Set(confirmed.map(visit => visit.date))) {
    visits[date] = visits[date].map(visit => ids.has(visit.id) ? { ...visit, status: "done" } : visit);
  }
  try { storePlanning({ ...db, visits }); }
  catch (error) { return setVisitNotice("pendingReviewError", error.message); }
  $("pendingVisitsDialog").close();
  render();
  $("statsTitle").focus();
  toast(`${visitCount(confirmed.length)} confirmée${confirmed.length > 1 ? "s" : ""}. Les heures réalisées sont à jour.`);
}

function bindWorkflows() {
  $("visitForm").onsubmit = saveVisit;
  ["visitDate", "visitStart", "visitEnd", "repeatVisit", "repeatUntil"].forEach(id => {
    $(id).oninput = () => { setVisitNotice("visitError", ""); refreshVisitDraft(); };
  });
  $("visitStatus").onchange = () => {
    automaticVisitStatus = false;
    setVisitNotice("visitError", "");
    refreshVisitDraft();
  };
  $("visitDistance").oninput = () => setVisitNotice("visitError", "");
  $("duplicateVisitBtn").onclick = duplicateVisit;
  $("deleteVisitBtn").onclick = moveVisitToTrash;
  $("archivePersonBtn").onclick = toggleArchivePerson;
  [["activePeopleBtn", false], ["archivedPeopleBtn", true]].forEach(([id, archived]) => {
    $(id).onclick = () => { showArchivedPeople = archived; renderPeople(); };
  });
  $("openTrashBtn").onclick = () => {
    renderTrash();
    setVisitNotice("trashMessage", "");
    $("trashDialog").showModal();
  };
  $("trashList").onclick = event => {
    const trigger = event.target.closest("[data-restore-visit]");
    if (trigger) restoreVisitFromTrash(trigger.dataset.restoreVisit);
  };
  $("backupBtn").onclick = exportBackup;
  $("reminderBackupBtn").onclick = () => $("dataDialog").showModal();
  $("snoozeBackupBtn").onclick = () => {
    try { localStorage.setItem(BACKUP_SNOOZE_KEY, String(new Date().getTime() + 7 * DAY_MS)); }
    catch { /* Keep the dismissal for the current screen. */ }
    $("backupReminder").hidden = true;
    $("backupStatusDot").hidden = true;
  };
  $("prevStatsMonth").onclick = () => moveMonth(-1);
  $("nextStatsMonth").onclick = () => moveMonth(1);
  $("openPendingVisitsBtn").onclick = openPendingReview;
  $("pendingVisitsList").onchange = updatePendingSelection;
  $("selectPendingVisits").onchange = () => {
    const checked = $("selectPendingVisits").checked;
    pendingReviewInputs().forEach(input => { input.checked = checked; });
    updatePendingSelection();
  };
  $("confirmPendingVisitsBtn").onclick = confirmPendingVisits;
  $("openReportBtn").onclick = () => {
    const ids = [...new Set(monthVisits().map(visit => visit.personId))];
    ids.sort((a, b) => beneficiaryName(person(a)).localeCompare(beneficiaryName(person(b)), "fr"));
    $("reportPerson").replaceChildren(new Option("Tous les bénéficiaires", ""), ...ids.map(id => new Option(beneficiaryName(person(id)), id)));
    $("reportPerson").value = "";
    $("reportHideNames").checked = false;
    renderMonthlyReport();
    $("reportDialog").showModal();
  };
  $("reportHideNames").onchange = renderMonthlyReport;
  $("reportPerson").onchange = renderMonthlyReport;
  $("printReportBtn").onclick = () => {
    $("printedReport").innerHTML = $("reportDocument").innerHTML;
    document.body.classList.add("printing-report");
    window.print();
  };
  $("reportDialog").addEventListener("close", () => {
    document.body.classList.remove("printing-report");
    $("printedReport").innerHTML = "";
  });
}
