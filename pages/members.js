/**
 * Members page — add, edit, delete members and their payment numbers.
 */

const tourId = UI.getActiveTourId();
if (!tourId) window.location.href = "/index.html";

document.getElementById("add-member").addEventListener("click", () => openForm());

render();

function render() {
  const members = Storage.getMembers(tourId);
  const list = document.getElementById("member-list");
  const empty = document.getElementById("empty-members");
  list.innerHTML = "";
  empty.hidden = members.length > 0;

  members.forEach((m) => {
    const li = UI.el(`
      <li class="list-item">
        <div>
          <div><strong>${UI.escapeHtml(m.name)}</strong></div>
          <div class="meta">
            ${UI.escapeHtml(m.phone || "no phone")}
            ${m.bkashNumber ? " · Bkash " + UI.escapeHtml(m.bkashNumber) : ""}
          </div>
        </div>
        <button class="btn btn-ghost">Edit</button>
      </li>
    `);
    li.querySelector("button").addEventListener("click", () => openForm(m));
    list.appendChild(li);
  });
}

function openForm(existing) {
  const m = existing || Models.newMember({ tourId });
  UI.openModal(
    `
    <h2 style="margin-top:0">${existing ? "Edit Member" : "Add Member"}</h2>
    <form id="member-form">
      <label>Name</label>
      <input type="text" name="name" required value="${UI.escapeHtml(m.name)}" placeholder="Rahim">
      <label>Phone</label>
      <input type="tel" name="phone" value="${UI.escapeHtml(m.phone)}" placeholder="01XXXXXXXXX">
      <label>Bkash number</label>
      <input type="tel" name="bkashNumber" value="${UI.escapeHtml(m.bkashNumber)}" placeholder="01XXXXXXXXX">
      <label>Nagad number</label>
      <input type="tel" name="nagadNumber" value="${UI.escapeHtml(m.nagadNumber)}" placeholder="01XXXXXXXXX">
      <label>Rocket number</label>
      <input type="tel" name="rocketNumber" value="${UI.escapeHtml(m.rocketNumber)}" placeholder="01XXXXXXXXX-8">
      <div style="display:flex;gap:8px;margin-top:8px">
        ${existing ? '<button type="button" class="btn btn-danger" data-action="delete">Delete</button>' : ""}
        <button type="button" class="btn" data-action="cancel" style="margin-left:auto">Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button>
      </div>
    </form>
  `,
    (root, close) => {
      root.querySelector('[data-action="cancel"]').addEventListener("click", close);
      const delBtn = root.querySelector('[data-action="delete"]');
      if (delBtn) {
        delBtn.addEventListener("click", () => {
          if (confirm("Delete this member?")) {
            Storage.deleteMember(m.id);
            UI.toast("Member deleted");
            close();
            render();
          }
        });
      }
      root.querySelector("#member-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const updated = Models.newMember({
          ...m,
          name: fd.get("name").trim(),
          phone: fd.get("phone").trim(),
          bkashNumber: fd.get("bkashNumber").trim(),
          nagadNumber: fd.get("nagadNumber").trim(),
          rocketNumber: fd.get("rocketNumber").trim(),
        });
        Storage.saveMember(updated);
        if (!existing) {
          Storage.logActivity(tourId, "member", `Added member ${updated.name}`);
        }
        UI.toast(existing ? "Member updated" : "Member added");
        close();
        render();
      });
    }
  );
}