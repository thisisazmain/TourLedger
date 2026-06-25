/**
 * Tour settings — edit or delete the active tour.
 */

const tourId = UI.getActiveTourId();
if (!tourId) window.location.href = "/index.html";

const tour = Storage.getTour(tourId);

const form = document.getElementById("tour-form");
form.innerHTML = `
  <label>Tour name</label>
  <input type="text" name="name" required value="${UI.escapeHtml(tour.name)}">
  <label>Destination</label>
  <input type="text" name="destination" value="${UI.escapeHtml(tour.destination)}">
  <label>Start date</label>
  <input type="date" name="startDate" value="${UI.escapeHtml(tour.startDate)}">
  <label>End date</label>
  <input type="date" name="endDate" value="${UI.escapeHtml(tour.endDate)}">
  <label>Expected budget (BDT)</label>
  <input type="number" name="expectedBudget" min="0" step="1" value="${tour.expectedBudget || ""}">
  <button type="submit" class="btn btn-primary btn-block">Save</button>
`;

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const fd = new FormData(form);
  const updated = Models.newTour({
    ...tour,
    name: fd.get("name").trim(),
    destination: fd.get("destination").trim(),
    startDate: fd.get("startDate"),
    endDate: fd.get("endDate"),
    expectedBudget: Number(fd.get("expectedBudget")) || 0,
  });
  Storage.saveTour(updated);
  UI.toast("Tour updated");
  setTimeout(() => (window.location.href = "/pages/dashboard.html"), 400);
});

document.getElementById("delete-tour").addEventListener("click", () => {
  if (confirm("Delete this tour and ALL its data? This cannot be undone.")) {
    Storage.deleteTour(tourId);
    UI.setActiveTourId(null);
    UI.toast("Tour deleted");
    setTimeout(() => (window.location.href = "/index.html"), 400);
  }
});