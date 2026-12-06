let finishTarget = null;
let briefTarget = null;
let tourRenderedAt = null;

function visitPhase(date, visit, now) {
  const { start, end } = visitInterval(date, visit);
  const minute = planningMinute(now);
  return minute < start ? "future" : minute < end ? "current" : "past";
}

function refreshTourClock() {
  if (document.hidden || !tourRenderedAt) return;
  const now = new Date();
  const key = dateKey(selectedDate);
  if ($("briefDialog").open && briefTarget) {
    const { date, id } = briefTarget;
    const visit = db.visits[date]?.find(entry => entry.id === id);
    if (visit) {
      const phase = visitPhase(date, visit, now);
      $("briefFinish").hidden = visit.status !== "planned" || phase === "future";
      $("briefTasks").querySelectorAll("input").forEach(input => { input.disabled = visit.status === "cancelled" || phase === "future"; });
      if (visit.status === "planned") {
        const badge = $("briefWhen").querySelector(".visit-status");
        badge.dataset.status = phase === "past" ? "review" : "planned";
        badge.textContent = phase === "past" ? "À confirmer" : statusLabel(visit);
      }
    }
  }
  if (activePage !== "planningPage" || planningView !== "day" || document.querySelector("dialog[open]")) return;
  if (key === dateKey(tourRenderedAt) && key !== dateKey(now)) {
    selectedDate = new Date(now);
    currentMonth = new Date(now);
    render();
  } else if ((db.visits[key] || []).some(visit => visit.status === "planned" && visitPhase(key, visit, now) !== visitPhase(key, visit, tourRenderedAt))) {
    const focused = document.activeElement;
    const card = focused?.closest(".route-visit");
    const activeIndex = card ? [...card.querySelectorAll("button,a")].indexOf(focused) : -1;
    renderDay();
    if (activeIndex >= 0) {
      const updated = [...$("visitsList").children].find(entry => entry.dataset.visit === card.dataset.visit);
      updated?.querySelectorAll("button,a")[activeIndex]?.focus({ preventScroll: true });
    }
  }
}

function contactLinks(beneficiary) {
  const phone = beneficiary?.phone?.trim() || "";
  const dial = /^\+?[\d\s().-]+$/.test(phone) ? phone.replace(/[^\d+]/g, "") : "";
  const address = beneficiary?.address?.trim();
  const maps = address && `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: address })}`;
  return [
    dial.length >= 3 ? `<a class="route-action" href="tel:${dial}" aria-label="Appeler ${esc(beneficiary.name)}">Appeler</a>` : "",
    maps ? `<a class="route-action" href="${esc(maps)}" target="_blank" rel="noopener noreferrer" aria-label="Itinéraire vers ${esc(beneficiary.name)}">Itinéraire</a>` : ""
  ].join("");
}

function dayVisitCard(visit, date, isNext, now) {
  const beneficiary = person(visit.personId);
  const name = beneficiaryName(beneficiary);
  const safeName = esc(name);
  const started = visitInterval(date, visit).start <= planningMinute(now);
  const planned = visit.status === "planned";
  const past = planned && !isNext && hasVisitEnded(date, visit, now);
  const canFinish = planned && started;
  const actions = [
    planned ? contactLinks(beneficiary) : "",
    canFinish ? `<button type="button" class="route-action route-finish" data-finish aria-label="Terminer la visite de ${safeName}">Terminer</button>` : ""
  ].filter(Boolean).join("");

  const card = document.createElement("article");
  card.className = `route-visit${isNext ? " next-route-visit" : ""}`;
  card.dataset.color = colorOf(beneficiary);
  card.dataset.status = visit.status;
  card.dataset.visit = visit.id;
  card.innerHTML = `
    ${isNext ? `<p class="next-visit-label">${started ? "Créneau en cours" : "Prochaine intervention"}</p>` : ""}
    <button class="route-visit-main" type="button" data-brief aria-label="Ouvrir la visite de ${safeName}, ${visit.start} à ${visit.end}">
      <span class="route-visit-copy"><span class="route-time">${visit.start} – ${visit.end}</span><strong>${safeName}</strong>${beneficiary?.address ? `<span class="route-address">${esc(beneficiary.address)}</span>` : ""}</span>
      <span class="route-side">${isNext ? "" : past ? '<span class="visit-status" data-status="review">À confirmer</span>' : statusBadge(visit)}<span aria-hidden="true">›</span></span>
    </button>
    ${visit.distanceKm != null ? `<p class="route-visit-meta">Distance saisie · ${fmtDistance(visit.distanceKm)}</p>` : ""}
    ${actions ? `<div class="route-actions">${actions}</div>` : ""}`;
  card.onclick = event => {
    if (event.target.closest("[data-finish]")) openFinishVisit(date, visit.id);
    if (event.target.closest("[data-brief]")) openVisitBrief(date, visit.id);
  };
  return card;
}

function renderDayStrip() {
  const start = mondayOf(selectedDate);
  const selected = dateKey(selectedDate);
  const today = dateKey(new Date());
  $("dayStrip").innerHTML = ["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"].map((label, index) => {
    const day = addDays(start, index);
    const key = dateKey(day);
    const count = (db.visits[key] || []).filter(visit => visit.status !== "cancelled").length;
    return `<button type="button" data-strip-day="${key}" aria-pressed="${selected === key}" ${today === key ? 'aria-current="date"' : ""} aria-label="${fullDay(day)}, ${visitCount(count)}"><span>${label}</span><strong>${day.getDate()}</strong><i aria-hidden="true" class="${count ? "occupied" : ""}"></i></button>`;
  }).join("");
}

function previousVisitOutcome(visit, date) {
  const before = Math.min(visitInterval(date, visit).start, planningMinute(new Date()));
  let latest = null;
  for (const [day, visits] of Object.entries(db.visits)) {
    for (const entry of visits) {
      if (entry.id === visit.id || entry.personId !== visit.personId || entry.status !== "done" || !entry.outcome?.trim()) continue;
      const end = visitInterval(day, entry).end;
      if (end <= before && (!latest || end > latest.end)) latest = { day, entry, end };
    }
  }
  return latest;
}

function renderBriefTasks(visit, date) {
  const tasks = visit.tasks || [];
  $("briefTasksBlock").hidden = !tasks.length;
  $("briefTasksTitle").textContent = `Tâches du passage · ${tasks.filter(task => task.done).length}/${tasks.length}`;
  const locked = visit.status === "cancelled" || visitInterval(date, visit).start > planningMinute(new Date());
  $("briefTasks").innerHTML = tasks.map((task, index) =>
    `<label class="brief-task"><input type="checkbox" data-task="${index}" ${task.done ? "checked" : ""} ${locked ? "disabled" : ""}><span>${esc(task.label)}</span></label>`
  ).join("");
}

function openVisitBrief(date, id) {
  const visit = db.visits[date]?.find(entry => entry.id === id);
  if (!visit) return;
  briefTarget = { date, id };
  const p = person(visit.personId);
  const last = previousVisitOutcome(visit, date);
  $("briefDialog").dataset.color = colorOf(p);
  $("briefDate").textContent = visitIsoLabel(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  $("briefName").textContent = beneficiaryName(p);
  const badge = visit.status === "planned" && hasVisitEnded(date, visit)
    ? '<span class="visit-status" data-status="review">À confirmer</span>' : statusBadge(visit);
  $("briefWhen").innerHTML = `<strong>${visit.start} – ${visit.end}</strong>${badge}<small>${fmt(duration(visit.start, visit.end))} d’intervention · Trajet ${travelLabel(visit)}</small>`;
  for (const [field, value] of [["Instructions", p?.notes], ["Note", visit.note], ["Outcome", visit.outcome], ["Last", last?.entry.outcome]]) {
    $("brief" + field).textContent = value || "";
    $("brief" + field + "Block").hidden = !value;
  }
  $("briefLastDate").textContent = last ? visitIsoLabel(last.day, { day: "numeric", month: "long", year: "numeric" }) : "";
  $("briefContact").innerHTML = [p?.address, p?.phone].filter(Boolean).map(line => `<p>${esc(line)}</p>`).join("") + contactLinks(p);
  $("briefContact").hidden = !p?.address && !p?.phone;
  renderBriefTasks(visit, date);
  setVisitNotice("briefTaskError", "");
  $("briefFinish").hidden = visit.status !== "planned" || visitInterval(date, visit).start > planningMinute(new Date());
  $("briefDialog").showModal();
}

function finishTargetVisit() {
  return finishTarget && db.visits[finishTarget.date]?.find(visit => visit.id === finishTarget.id);
}

function openFinishVisit(date, id) {
  finishTarget = { date, id };
  const entry = finishTargetVisit();
  const now = new Date();
  if (!entry || entry.status !== "planned" || visitInterval(date, entry).start > planningMinute(now)) {
    finishTarget = null;
    return;
  }
  const interval = visitInterval(date, entry);
  const minute = planningMinute(now);
  const editedEnd = minute < interval.end ? `${pad(now.getHours())}:${pad(now.getMinutes())}` : entry.end;
  $("finishVisitDate").textContent = visitIsoLabel(date, { weekday: "long", day: "numeric", month: "long" });
  $("finishVisitName").textContent = beneficiaryName(person(entry.personId));
  $("finishVisitStart").value = entry.start;
  $("finishVisitEnd").value = editedEnd;
  const travelMinutes = parseTime(entry.travel);
  $("finishVisitTravel").value = travelMinutes ? String(travelMinutes) : "";
  $("finishVisitDistance").value = entry.distanceKm == null ? "" : String(entry.distanceKm).replace(".", ",");
  $("finishVisitOutcome").value = entry.outcome || "";
  setVisitNotice("finishVisitError", "");
  refreshFinishVisit();
  $("finishVisitDialog").showModal();
}

function refreshFinishVisit() {
  const visit = finishTargetVisit();
  const start = $("finishVisitStart").value;
  const end = $("finishVisitEnd").value;
  const length = isTime(start) && isTime(end) ? duration(start, end) : 0;
  const overnight = length && parseTime(end) < parseTime(start);
  $("finishVisitDuration").textContent = length ? `${fmt(length)} de travail${overnight ? " · Fin le lendemain" : ""}` : "Renseignez le début et la fin réels.";
  const count = visit && length ? visitDraftConflictCount(finishTarget.date, { ...visit, start, end }, finishTarget.date, visit.id) : 0;
  setVisitNotice("finishVisitConflict", count ? `Cet horaire chevauche ${visitCount(count)}.` : "");
}

function saveFinishedVisit(event) {
  event.preventDefault();
  const source = finishTargetVisit();
  const fail = message => setVisitNotice("finishVisitError", message);
  if (!source || source.status !== "planned") return fail("Cette visite a changé. Fermez puis rouvrez sa fiche.");
  const { date } = finishTarget;
  const start = $("finishVisitStart").value;
  const end = $("finishVisitEnd").value;
  const travel = parseTravelMinutes($("finishVisitTravel").value, source.travel);
  const distanceKm = parseVisitDistance($("finishVisitDistance").value);
  if (!isTime(start) || !isTime(end) || !duration(start, end)) return fail("Vérifiez le début et la fin réels.");
  if (!travel) return fail("Saisissez la durée du trajet en minutes entières, de 0 à 1 439.");
  if (!hasVisitEnded(date, { start, end })) return fail("La fin réelle doit correspondre à un horaire déjà passé.");
  if (Number.isNaN(distanceKm)) return fail("Saisissez une distance positive ou nulle, par ex. 12,5.");
  const visit = { ...source, start, end, travel, status: "done" };
  const outcome = $("finishVisitOutcome").value.trim();
  if (outcome) visit.outcome = outcome;
  else delete visit.outcome;
  if (distanceKm === null) delete visit.distanceKm;
  else visit.distanceKm = distanceKm;
  const visits = { ...db.visits, [date]: db.visits[date].map(entry => entry.id === source.id ? visit : entry) };
  try { storePlanning({ ...db, visits }); }
  catch (error) { return fail(error.message); }
  $("finishVisitDialog").close();
  render();
  $("selectedDateTitle").focus();
  toast("Visite réalisée. Les heures et le trajet sont enregistrés.");
}

function bindFieldwork() {
  document.addEventListener("visibilitychange", refreshTourClock);
  window.addEventListener("pageshow", refreshTourClock);
  // Align changes of status with the minute displayed on the phone.
  const tick = () => {
    refreshTourClock();
    setTimeout(tick, 60000 - Date.now() % 60000);
  };
  setTimeout(tick, 60000 - Date.now() % 60000);
  $("dayStrip").onclick = event => {
    const key = event.target.closest("[data-strip-day]")?.dataset.stripDay;
    if (!key) return;
    selectedDate = new Date(key + "T12:00:00");
    currentMonth = new Date(selectedDate);
    render();
    $("dayStrip").querySelector('[aria-pressed="true"]').focus();
  };
  $("briefEdit").onclick = () => {
    const { date, id } = briefTarget;
    const visit = db.visits[date]?.find(entry => entry.id === id);
    if (!visit) return;
    $("briefDialog").close();
    setVisitFields(visit, date, true);
    $("visitDialog").showModal();
  };
  $("briefFinish").onclick = () => {
    const { date, id } = briefTarget;
    $("briefDialog").close();
    openFinishVisit(date, id);
  };
  $("briefTasks").onchange = event => {
    const input = event.target.closest("[data-task]");
    if (!input || input.disabled || !briefTarget) return;
    const { date, id } = briefTarget;
    const visit = db.visits[date]?.find(entry => entry.id === id);
    const index = Number(input.dataset.task);
    if (!visit?.tasks?.[index]) return;
    const tasks = visit.tasks.map((task, i) => i === index ? { ...task, done: input.checked } : task);
    const visits = { ...db.visits, [date]: db.visits[date].map(entry => entry.id === id ? { ...entry, tasks } : entry) };
    try { storePlanning({ ...db, visits }); }
    catch (error) { input.checked = visit.tasks[index].done; return setVisitNotice("briefTaskError", error.message); }
    setVisitNotice("briefTaskError", "");
    $("briefTasksTitle").textContent = `Tâches du passage · ${tasks.filter(task => task.done).length}/${tasks.length}`;
  };
  $("finishVisitForm").onsubmit = saveFinishedVisit;
  ["finishVisitStart", "finishVisitEnd", "finishVisitTravel", "finishVisitDistance"].forEach(id => {
    $(id).oninput = () => { setVisitNotice("finishVisitError", ""); refreshFinishVisit(); };
  });
  $("finishVisitDialog").addEventListener("close", () => { finishTarget = null; });
}
