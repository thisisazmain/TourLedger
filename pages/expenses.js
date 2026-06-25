/**
 * Expenses page — list + create/edit form for tour expenses.
 * Each expense can be split only among a chosen subset of members.
 *
 * Each expense is paid by EITHER the Tour Wallet OR a single member who
 * paid out of pocket. The "Paid by" dropdown exposes both. We use the
 * sentinel string "__wallet__" to represent the wallet option.
 */

const WALLET_PAYER = "__wallet__";

const tourId = UI.getActiveTourId();
if (!tourId) window.location.href = "/index.html";

document.getElementById("add-expense").addEventListener("click", () => openForm());
render();

function render() {
  const items = Storage.getExpenses(tourId)
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  const list = document.getElementById("expense-list");
  const empty = document.getElementById("empty-expense");
  list.innerHTML = "";
  empty.hidden = items.length > 0;

  items.forEach((e) => {
    const share = e.participants.length
      ? e.amount / e.participants.length
      : e.amount;
    const fromWallet = e.paidFromWallet !== false;
    const payerLabel = fromWallet
      ? "paid by Tour Wallet"
      : `paid by ${UI.escapeHtml(UI.memberName(e.paidBy))}`;
    const li = UI.el(`
      <li class="list-item">
        <div>
          <div><strong>${UI.escapeHtml(e.title)}</strong></div>
          <div class="meta">
            ${UI.escapeHtml(e.category)} · ${UI.fmt.date(e.date)} ·
            ${payerLabel} ·
            split ${e.participants.length}
          </div>
          <div class="meta">share ${UI.fmt.money(share)} each</div>
        </div>
        <div style="text-align:right">
          <div class="amount negative">${UI.fmt.money(e.amount)}</div>
          <button class="btn btn-ghost">Edit</button>
        </div>
      </li>
    `);
    li.querySelector("button").addEventListener("click", () => openForm(e));
    list.appendChild(li);
  });
}

function openForm(existing) {
  const members = Storage.getMembers(tourId);
  if (members.length === 0) {
    UI.toast("Add members first");
    setTimeout(() => (window.location.href = "/pages/members.html"), 600);
    return;
  }
  const e =
    existing ||
    Models.newExpense({ tourId, participants: members.map((m) => m.id) });

  // Resolve the current "Paid by" selection. Wallet-paid expenses have
  // paidBy === null and paidFromWallet === true; pre-existing records from
  // before the wallet option was added may have paidFromWallet === true and
  // a leftover memberId — treat those as wallet too.
  const selectedPayer =
    e.paidFromWallet !== false ? WALLET_PAYER : e.paidBy;

  UI.openModal(
    `
    <h2 style="margin-top:0">${existing ? "Edit Expense" : "New Expense"}</h2>
    <form id="e-form">
      <label>Title</label>
      <input type="text" name="title" required value="${UI.escapeHtml(e.title)}" placeholder="Train ticket">
      <label>Amount (BDT)</label>
      <input type="number" name="amount" min="0" step="1" required value="${e.amount || ""}">
      <label>Category</label>
      <select name="category">
        ${Models.EXPENSE_CATEGORIES.map(
          (c) =>
            `<option ${c === e.category ? "selected" : ""}>${c}</option>`
        ).join("")}
      </select>
      <label>Paid by</label>
      <select name="paidBy" required>
        <option value="${WALLET_PAYER}" ${selectedPayer === WALLET_PAYER ? "selected" : ""}>💰 Tour Wallet</option>
        ${members
          .map(
            (m) =>
              `<option value="${m.id}" ${m.id === selectedPayer ? "selected" : ""}>${UI.escapeHtml(
                m.name
              )}</option>`
          )
          .join("")}
      </select>
      <label>Date</label>
      <input type="date" name="date" value="${UI.escapeHtml(e.date)}">
      <label>Notes (optional)</label>
      <textarea name="notes" placeholder="">${UI.escapeHtml(e.notes)}</textarea>

      <label>Split among (tap to toggle)</label>
      <div class="chip-row" id="participants">
        ${members
          .map((m) => {
            const sel = e.participants.includes(m.id);
            return `<span class="chip ${sel ? "selected" : ""}" data-id="${m.id}">${UI.escapeHtml(
              m.name
            )}</span>`;
          })
          .join("")}
      </div>

      <div style="display:flex;gap:8px;margin-top:8px">
        ${existing ? '<button type="button" class="btn btn-danger" data-action="delete">Delete</button>' : ""}
        <button type="button" class="btn" data-action="cancel" style="margin-left:auto">Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button>
      </div>
    </form>
  `,
    (root, close) => {
      const selected = new Set(e.participants);
      root.querySelectorAll("#participants .chip").forEach((chip) => {
        chip.addEventListener("click", () => {
          const id = chip.dataset.id;
          if (selected.has(id)) {
            selected.delete(id);
            chip.classList.remove("selected");
          } else {
            selected.add(id);
            chip.classList.add("selected");
          }
        });
      });

      root.querySelector('[data-action="cancel"]').addEventListener("click", close);
      const del = root.querySelector('[data-action="delete"]');
      if (del) {
        del.addEventListener("click", () => {
          if (confirm("Delete this expense?")) {
            Storage.deleteExpense(e.id);
            UI.toast("Expense deleted");
            close();
            render();
          }
        });
      }
      root.querySelector("#e-form").addEventListener("submit", (ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.target);
        const rawPayer = fd.get("paidBy");
        const fromWallet = rawPayer === WALLET_PAYER;
        const updated = Models.newExpense({
          ...e,
          title: fd.get("title").trim(),
          amount: Number(fd.get("amount")) || 0,
          category: fd.get("category"),
          // Wallet-paid expenses have paidBy === null. Out-of-pocket ones
          // carry the member's id and flip paidFromWallet off.
          paidBy: fromWallet ? null : rawPayer,
          paidFromWallet: fromWallet,
          date: fd.get("date"),
          notes: fd.get("notes").trim(),
          participants: [...selected],
        });
        if (updated.participants.length === 0) {
          UI.toast("Select at least one participant");
          return;
        }
        Storage.saveExpense(updated);
        const payerName = fromWallet
          ? "Tour Wallet"
          : UI.memberName(updated.paidBy);
        Storage.logActivity(
          tourId,
          "expense",
          `${updated.title} · ${UI.fmt.money(updated.amount)} · paid by ${payerName}`
        );
        UI.toast(existing ? "Expense updated" : "Expense added");
        close();
        render();
      });
    }
  );
}
