/**
 * Dashboard page — summary view of a single active tour.
 */

const tourId = UI.getActiveTourId();
if (!tourId) {
  window.location.href = "/index.html";
}

const tour = Storage.getTour(tourId);
if (!tour) {
  UI.setActiveTourId(null);
  window.location.href = "/index.html";
}

render();

document.getElementById("tour-settings").addEventListener("click", () => {
  window.location.href = "/pages/tour-settings.html";
});
document.getElementById("export-link").addEventListener("click", (e) => {
  e.preventDefault();
  window.location.href = "/pages/export.html";
});

function render() {
  renderHeader();
  renderWallet();
  renderRecent();
}

function renderHeader() {
  const members = Storage.getMembers(tourId);
  const root = document.getElementById("header-card");
  root.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <div>
        <h2 style="margin:0">${UI.escapeHtml(tour.name)}</h2>
        <div class="meta" style="color:var(--muted);font-size:0.9rem;margin-top:4px">
          ${UI.escapeHtml(tour.destination || "No destination")} ·
          ${UI.fmt.date(tour.startDate)} → ${UI.fmt.date(tour.endDate)}
        </div>
      </div>
      <div style="text-align:right">
        <div class="amount">${UI.fmt.money(tour.expectedBudget)}</div>
        <div class="meta" style="color:var(--muted);font-size:0.85rem">budget</div>
      </div>
    </div>
    <div class="meta" style="margin-top:8px;color:var(--muted);font-size:0.9rem">
      ${members.length} member${members.length === 1 ? "" : "s"}
    </div>
  `;
}

function renderWallet() {
  const wallet = Settlement.computeWallet(tourId);
  const grid = document.getElementById("wallet-grid");
  grid.innerHTML = `
    <div class="stat">
      <div class="label">Contributions</div>
      <div class="value" style="color:var(--success)">${UI.fmt.money(wallet.totalContributions)}</div>
    </div>
    <div class="stat">
      <div class="label">Wallet Expenses</div>
      <div class="value" style="color:var(--danger)">${UI.fmt.money(wallet.walletExpenses)}</div>
    </div>
    <div class="stat">
      <div class="label">Out-of-pocket</div>
      <div class="value">${UI.fmt.money(wallet.outOfPocketExpenses)}</div>
    </div>
    <div class="stat" style="grid-column:span 2">
      <div class="label">Wallet Remaining</div>
      <div class="value">${UI.fmt.money(wallet.remaining)}</div>
    </div>
  `;

  const bar = document.getElementById("budget-bar");
  if (!tour.expectedBudget) {
    bar.innerHTML = `<div class="meta" style="color:var(--muted)">Set an expected budget to track usage.</div>`;
    return;
  }
  const pct = Math.min(wallet.budgetUsagePct, 100);
  const cls =
    wallet.budgetUsagePct >= 100
      ? "danger"
      : wallet.budgetUsagePct >= 90
      ? "warning"
      : "";
  bar.innerHTML = `
    <div style="display:flex;justify-content:space-between;font-size:0.85rem;color:var(--muted)">
      <span>Budget used</span>
      <span>${wallet.budgetUsagePct}%</span>
    </div>
    <div class="progress ${cls}"><div style="width:${pct}%"></div></div>
    ${
      wallet.budgetUsagePct >= 90
        ? `<div class="meta" style="color:${
            wallet.budgetUsagePct >= 100 ? "var(--danger)" : "var(--warning)"
          };margin-top:6px">
            ⚠ ${
              wallet.budgetUsagePct >= 100
                ? "You have exceeded the planned budget."
                : "You are close to your planned budget."
            }
          </div>`
        : ""
    }
  `;
}

function renderRecent() {
  const expenses = Storage.getExpenses(tourId)
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 5);
  const root = document.getElementById("recent-expenses");
  const empty = document.getElementById("no-expenses");
  root.innerHTML = "";
  empty.hidden = expenses.length > 0;
  expenses.forEach((e) => {
    const fromWallet = e.paidFromWallet !== false;
    const payer = fromWallet
      ? "Tour Wallet"
      : UI.escapeHtml(UI.memberName(e.paidBy));
    const li = UI.el(`
      <li class="list-item">
        <div>
          <div><strong>${UI.escapeHtml(e.title)}</strong></div>
          <div class="meta">${UI.escapeHtml(e.category)} · ${UI.fmt.date(e.date)} · paid by ${payer}</div>
        </div>
        <div class="amount negative">${UI.fmt.money(e.amount)}</div>
      </li>
    `);
    root.appendChild(li);
  });
}