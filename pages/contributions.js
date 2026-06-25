/**
 * Contributions page — list of advance contributions.
 */

const tourId = UI.getActiveTourId();
if (!tourId) window.location.href = "/index.html";

document.getElementById("add-contrib").addEventListener("click", () => openForm());
render();

function render() {
  const items = Storage.getContributions(tourId)
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  const list = document.getElementById("contrib-list");
  const empty = document.getElementById("empty-contrib");
  list.innerHTML = "";
  empty.hidden = items.length > 0;

  items.forEach((c) => {
    const li = UI.el(`
      <li class="list-item">
        <div>
          <div><strong>${UI.escapeHtml(UI.memberName(c.memberId))}</strong></div>
          <div class="meta">${UI.fmt.date(c.date)}${c.note ? " · " + UI.escapeHtml(c.note) : ""}</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px">
          <div class="amount positive">${UI.fmt.money(c.amount)}</div>
          <button class="btn btn-ghost" aria-label="Delete">✕</button>
        </div>
      </li>
    `);
    li.querySelector("button").addEventListener("click", () => {
      if (confirm("Delete this contribution?")) {
        Storage.deleteContribution(c.id);
        UI.toast("Contribution deleted");
        render();
      }
    });
    list.appendChild(li);
  });
}

function openForm() {
  const members = Storage.getMembers(tourId);
  if (members.length === 0) {
    UI.toast("Add members first");
    setTimeout(() => (window.location.href = "/pages/members.html"), 600);
    return;
  }
  const c = Models.newContribution({ tourId });

  UI.openModal(
    `
    <h2 style="margin-top:0">New Contribution</h2>
    <form id="c-form">
      <label>Member</label>
      <select name="memberId" required>
        ${members
          .map((m) => `<option value="${m.id}">${UI.escapeHtml(m.name)}</option>`)
          .join("")}
      </select>
      <label>Amount (BDT)</label>
      <input type="number" name="amount" min="0" step="1" required placeholder="3200">
      <label>Date</label>
      <input type="date" name="date" value="${c.date}">
      <label>Note (optional)</label>
      <input type="text" name="note" placeholder="Cash advance">
      <div style="display:flex;gap:8px;margin-top:8px">
        <button type="button" class="btn" data-action="cancel">Cancel</button>
        <button type="submit" class="btn btn-primary" style="flex:1">Save</button>
      </div>
    </form>
  `,
    (root, close) => {
      root.querySelector('[data-action="cancel"]').addEventListener("click", close);
      root.querySelector("#c-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const saved = Models.newContribution({
          ...c,
          memberId: fd.get("memberId"),
          amount: Number(fd.get("amount")) || 0,
          date: fd.get("date"),
          note: fd.get("note").trim(),
        });
        Storage.saveContribution(saved);
        Storage.logActivity(
          tourId,
          "contribution",
          `${UI.memberName(saved.memberId)} contributed ${UI.fmt.money(saved.amount)}`
        );
        UI.toast("Contribution saved");
        close();
        render();
      });
    }
  );
}