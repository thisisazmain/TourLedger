/**
 * Tours page (index.html).
 * Lists all tours, lets the user create / edit / delete a tour.
 */

const listEl = document.getElementById("tour-list");
const emptyEl = document.getElementById("empty-tours");
document.getElementById("add-tour").addEventListener("click", () => openTourForm());

render();

function render() {
  const tours = Storage.getTours();
  listEl.innerHTML = "";
  emptyEl.hidden = tours.length > 0;

  tours
    .slice()
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .forEach((tour) => {
      const wallet = Settlement.computeWallet(tour.id);

      const li = UI.el(`
        <li class="list-item" data-id="${tour.id}">
          <div style="flex:1;min-width:0">
            <div><strong>${UI.escapeHtml(tour.name)}</strong></div>
            <div class="meta">${UI.escapeHtml(tour.destination || "—")} · ${UI.fmt.date(tour.startDate)} → ${UI.fmt.date(tour.endDate)}</div>
          </div>
          <div style="text-align:right;margin-right:8px">
            <div class="amount">${UI.fmt.money(wallet.totalExpenses)}</div>
            <div class="meta">spent</div>
          </div>
          <button class="btn btn-ghost" aria-label="More" data-action="more">⋯</button>
        </li>
      `);

      // Tap row to open the tour, tap "⋯" for edit/delete.
      // (We attach to the row but stop propagation on the button.)
      li.addEventListener("click", (e) => {
        if (e.target.closest('[data-action="more"]')) {
          e.stopPropagation();
          openTourActions(tour);
          return;
        }
        UI.setActiveTourId(tour.id);
        window.location.href = "/pages/dashboard.html";
      });

      // Right-click on desktop still works for edit/delete.
      li.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        openTourActions(tour);
      });

      listEl.appendChild(li);
    });
}

function openTourActions(tour) {
  UI.openModal(
    `
    <h2 style="margin-top:0">${UI.escapeHtml(tour.name)}</h2>
    <p class="meta" style="color:var(--muted)">${UI.escapeHtml(tour.destination || "")}</p>
    <button class="btn btn-block" data-action="edit">Edit Tour</button>
    <button class="btn btn-block" data-action="delete" style="margin-top:8px;color:var(--danger)">Delete Tour</button>
    <button class="btn btn-ghost btn-block" data-action="cancel" style="margin-top:8px">Cancel</button>
  `,
    (root, close) => {
      root.querySelector('[data-action="cancel"]').addEventListener("click", close);
      root.querySelector('[data-action="edit"]').addEventListener("click", () => {
        close();
        openTourForm(tour);
      });
      root.querySelector('[data-action="delete"]').addEventListener("click", () => {
        if (confirm("Delete this tour and ALL its data? This cannot be undone.")) {
          Storage.deleteTour(tour.id);
          UI.toast("Tour deleted");
          render();
        }
        close();
      });
    }
  );
}

function openTourForm(existing) {
  const t = existing || Models.newTour({});

  UI.openModal(
    `
    <h2 style="margin-top:0">${existing ? "Edit Tour" : "New Tour"}</h2>
    <form id="tour-form">
      <label>Tour name</label>
      <input type="text" name="name" required value="${UI.escapeHtml(t.name)}" placeholder="Cox's Bazar Trip">
      <label>Destination</label>
      <input type="text" name="destination" value="${UI.escapeHtml(t.destination)}" placeholder="Cox's Bazar">
      <label>Start date</label>
      <input type="date" name="startDate" value="${UI.escapeHtml(t.startDate)}">
      <label>End date</label>
      <input type="date" name="endDate" value="${UI.escapeHtml(t.endDate)}">
      <label>Expected budget (BDT)</label>
      <input type="number" name="expectedBudget" min="0" step="1" value="${t.expectedBudget || ""}" placeholder="10000">
      <div style="display:flex;gap:8px;margin-top:8px">
        <button type="button" class="btn" data-action="cancel">Cancel</button>
        <button type="submit" class="btn btn-primary" style="flex:1">Save</button>
      </div>
    </form>
  `,
    (root, close) => {
      root.querySelector('[data-action="cancel"]').addEventListener("click", close);
      root.querySelector("#tour-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const updated = Models.newTour({
          ...t,
          name: fd.get("name").trim(),
          destination: fd.get("destination").trim(),
          startDate: fd.get("startDate"),
          endDate: fd.get("endDate"),
          expectedBudget: Number(fd.get("expectedBudget")) || 0,
        });
        Storage.saveTour(updated);
        UI.toast(existing ? "Tour updated" : "Tour created");
        close();
        render();
      });
    }
  );
}