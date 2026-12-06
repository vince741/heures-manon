let finishTarget = null;

function dayVisitCard(visit, date, isNext, now) {
  const beneficiary = person(visit.personId);
  const name = beneficiaryName(beneficiary);
  const safeName = esc(name);
  const started = visitInterval(date, visit).start <= planningMinute(now);
  const planned = visit.status === "planned";
  const past = planned && !isNext && hasVisitEnded(date, visit, now);
  const telephone = (beneficiary?.phone || "").trim();
  const dial = /^\+?[\d\s().-]+$/.test(telephone) ? telephone.replace(/[^\d+]/g, "") : "";
  const address = beneficiary?.address?.trim();
  const directions = address && `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: address })}`;
  const canFinish = planned && started;
  const actions = [
    planned && dial.length >= 3 ? `<a class="route-action" href="tel:${dial}" aria-label="Appeler ${safeName}">Appeler</a>` : "",
    planned && directions ? `<a class="route-action" href="${esc(directions)}" target="_blank" rel="noopener noreferrer" aria-label="Itinéraire vers ${safeName}">Itinéraire</a>` : "",
    canFinish ? `<button type="button" class="route-action route-finish" data-finish aria-label="Terminer la visite de ${safeName}">Terminer</button>` : ""
  ].filter(Boolean).join("");

  const card = document.createElement("article");
  card.className = `route-visit${isNext ? " next-route-visit" : ""}`;
  card.dataset.color = colorOf(beneficiary);
  card.dataset.status = visit.status;
  card.innerHTML = `
    ${isNext ? `<p class="next-visit-label">${started ? "Intervention en cours" : "Prochaine intervention"}</p>` : ""}
    <button class="route-visit-main" type="button" data-edit aria-label="Ouvrir la visite de ${safeName}, ${visit.start} à ${visit.end}">
      <span class="route-visit-copy"><strong>${safeName}</strong><span class="route-time">${visit.start} – ${visit.end}</span></span>
      ${past ? '<span class="visit-status" data-status="review">À confirmer</span>' : statusBadge(visit)}
    </button>
    <p class="route-visit-meta">${fmt(duration(visit.start, visit.end))} d’intervention · Trajet ${travelLabel(visit)}</p>
    ${visit.note ? `<p class="route-visit-note">${esc(visit.note)}</p>` : ""}
    ${actions ? `<div class="route-actions">${actions}</div>` : ""}`;
  card.onclick = event => {
    if (event.target.closest("[data-finish]")) openFinishVisit(date, visit.id);
    if (event.target.closest("[data-edit]")) openVisit(visit.id);
  };
  return card;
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
  $("finishVisitForm").onsubmit = saveFinishedVisit;
  ["finishVisitStart", "finishVisitEnd", "finishVisitTravel", "finishVisitDistance"].forEach(id => {
    $(id).oninput = () => { setVisitNotice("finishVisitError", ""); refreshFinishVisit(); };
  });
  $("finishVisitDialog").addEventListener("close", () => { finishTarget = null; });
}
