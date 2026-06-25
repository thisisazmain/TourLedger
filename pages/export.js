/**
 * Export page — printable summary of a tour.
 */

const tourId = UI.getActiveTourId();
if (!tourId) window.location.href = "/index.html";

const bundle = Storage.getTourBundle(tourId);
const wallet = Settlement.computeWallet(tourId);
const breakdown = Settlement.computeBalanceBreakdown(tourId);
const balances = breakdown.net;
const txs = Settlement.computeSettlement(tourId);

document.getElementById("print-btn").addEventListener("click", () => window.print());

const summary = document.getElementById("summary");
summary.innerHTML = `
  <h1 style="margin-top:0">${UI.escapeHtml(bundle.tour.name)}</h1>
  <div class="meta" style="color:var(--muted)">
    ${UI.escapeHtml(bundle.tour.destination || "")} ·
    ${UI.fmt.date(bundle.tour.startDate)} → ${UI.fmt.date(bundle.tour.endDate)}
  </div>
  <hr style="border:none;border-top:1px solid var(--border);margin:12px 0">

  <h3>Tour Wallet</h3>
  <ul class="list">
    <li class="list-item"><span>Total Contributions</span><span class="amount positive">${UI.fmt.money(wallet.totalContributions)}</span></li>
    <li class="list-item"><span>Wallet Expenses</span><span class="amount negative">${UI.fmt.money(wallet.walletExpenses)}</span></li>
    <li class="list-item"><span>Out-of-pocket Expenses</span><span class="amount">${UI.fmt.money(wallet.outOfPocketExpenses)}</span></li>
    <li class="list-item"><span><strong>Wallet Remaining</strong></span><span class="amount"><strong>${UI.fmt.money(wallet.remaining)}</strong></span></li>
    <li class="list-item"><span>Budget</span><span class="amount">${UI.fmt.money(bundle.tour.expectedBudget)}</span></li>
    <li class="list-item"><span>Budget used</span><span>${wallet.budgetUsagePct}%</span></li>
  </ul>

  <h3>Members</h3>
  <ul class="list">
    ${bundle.members
      .map((m) => {
        const v = balances[m.id] || 0;
        const contrib = breakdown.contribution[m.id] || 0;
        const paid = breakdown.paid[m.id] || 0;
        const sh = breakdown.share[m.id] || 0;
        const label =
          v > 0.01
            ? `should receive ${UI.fmt.money(v)}`
            : v < -0.01
            ? `owes ${UI.fmt.money(-v)}`
            : "even";
        return `
      <li class="list-item">
        <div>
          <div><strong>${UI.escapeHtml(m.name)}</strong></div>
          <div class="meta">
            ${UI.escapeHtml(m.phone || "")}
            ${m.bkashNumber ? " · Bkash " + UI.escapeHtml(m.bkashNumber) : ""}
            ${m.nagadNumber ? " · Nagad " + UI.escapeHtml(m.nagadNumber) : ""}
            ${m.rocketNumber ? " · Rocket " + UI.escapeHtml(m.rocketNumber) : ""}
          </div>
          <div class="meta" style="margin-top:4px">
            ${UI.fmt.money(contrib)} in + ${UI.fmt.money(paid)} paid
            − ${UI.fmt.money(sh)} share = <strong>${UI.fmt.money(v)}</strong>
            &nbsp;<span style="color:var(--muted)">(${label})</span>
          </div>
        </div>
      </li>`;
      })
      .join("")}
  </ul>

  <h3>Contributions</h3>
  <ul class="list">
    ${
      bundle.contributions.length === 0
        ? `<li class="list-item meta" style="color:var(--muted)">No contributions</li>`
        : bundle.contributions
            .map(
              (c) => `
        <li class="list-item">
          <div>
            <div>${UI.escapeHtml(UI.memberName(c.memberId))}</div>
            <div class="meta">${UI.fmt.date(c.date)}${c.note ? " · " + UI.escapeHtml(c.note) : ""}</div>
          </div>
          <div class="amount positive">${UI.fmt.money(c.amount)}</div>
        </li>`
            )
            .join("")
    }
  </ul>

  <h3>Expenses</h3>
  <ul class="list">
    ${
      bundle.expenses.length === 0
        ? `<li class="list-item meta" style="color:var(--muted)">No expenses</li>`
        : bundle.expenses
            .map((e) => {
              const fromWallet = e.paidFromWallet !== false;
              const payer = fromWallet
                ? "Tour Wallet"
                : UI.escapeHtml(UI.memberName(e.paidBy));
              return `
        <li class="list-item">
          <div>
            <div><strong>${UI.escapeHtml(e.title)}</strong></div>
            <div class="meta">${UI.escapeHtml(e.category)} · ${UI.fmt.date(e.date)} · paid by ${payer} · split ${e.participants.length}</div>
          </div>
          <div class="amount negative">${UI.fmt.money(e.amount)}</div>
        </li>`;
            })
            .join("")
    }
  </ul>

  <h3>Settlement</h3>
  ${
    txs.length === 0
      ? `<div class="meta" style="color:var(--muted)">Everyone is even.</div>`
      : `<ul class="list">
          ${txs
            .map(
              (tx) => `
            <li class="list-item">
              <span>${UI.escapeHtml(UI.memberName(tx.from))} → ${UI.escapeHtml(UI.memberName(tx.to))}</span>
              <span class="amount">${UI.fmt.money(tx.amount)}</span>
            </li>`
            )
            .join("")}
        </ul>`
  }
`;
