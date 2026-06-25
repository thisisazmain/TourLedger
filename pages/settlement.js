/**
 * Settlement page — shows net balances, minimum-transaction list,
 * and copy-to-clipboard payment info per member.
 *
 * Sign convention:
 *   net > 0  ->  the member should RECEIVE money (creditor)
 *   net < 0  ->  the member OWES money (debtor)
 */

const tourId = UI.getActiveTourId();
if (!tourId) window.location.href = "/index.html";

render();

function render() {
  const breakdown = Settlement.computeBalanceBreakdown(tourId);
  const balances = breakdown.net;
  const wallet = Settlement.computeWallet(tourId);
  const txs = Settlement.computeSettlement(tourId);
  const members = Storage.getMembers(tourId);

  // Wallet summary card — independent of settlement, per Rule 6.
  const walletCard = document.getElementById("wallet-card");
  walletCard.innerHTML = `
    <h3 style="margin:0 0 6px">Tour Wallet</h3>
    <div class="stat-grid">
      <div class="stat">
        <div class="label">Contributions</div>
        <div class="value" style="font-size:0.95rem;color:var(--success)">${UI.fmt.money(wallet.totalContributions)}</div>
      </div>
      <div class="stat">
        <div class="label">Wallet Expenses</div>
        <div class="value" style="font-size:0.95rem;color:var(--danger)">${UI.fmt.money(wallet.walletExpenses)}</div>
      </div>
      <div class="stat" style="grid-column:span 2">
        <div class="label">Wallet Remaining</div>
        <div class="value" style="font-size:1rem">${UI.fmt.money(wallet.remaining)}</div>
      </div>
    </div>
    <div class="meta" style="color:var(--muted);margin-top:6px;font-size:0.85rem">
      The remaining cash stays in the shared pot. It is reflected in the net
      balance of whoever contributed the excess.
    </div>
  `;

  // Net balance list with full breakdown so the user can verify the math:
  //   net = contribution + paid − share
  const balancesEl = document.getElementById("balances");
  balancesEl.innerHTML = members
    .map((m) => {
      const v = balances[m.id] || 0;
      const contrib = breakdown.contribution[m.id] || 0;
      const paid = breakdown.paid[m.id] || 0;
      const sh = breakdown.share[m.id] || 0;
      // Convention: positive net = should receive, negative net = owes.
      const label =
        v > 0.01
          ? `should receive ${UI.fmt.money(v)}`
          : v < -0.01
          ? `owes ${UI.fmt.money(-v)}`
          : "even";
      return `
        <div class="card" style="margin-bottom:10px">
          <div style="display:flex;justify-content:space-between;align-items:baseline">
            <div><strong>${UI.escapeHtml(m.name)}</strong></div>
            <div class="amount ${v >= 0 ? "positive" : "negative"}">${UI.fmt.money(Math.abs(v))}</div>
          </div>
          <div class="meta" style="color:var(--muted);font-size:0.9rem;margin-top:2px">
            ${label}
          </div>
          <div class="stat-grid" style="margin-top:10px">
            <div class="stat">
              <div class="label">Contribution (in wallet)</div>
              <div class="value" style="font-size:0.95rem">${UI.fmt.money(contrib)}</div>
            </div>
            <div class="stat">
              <div class="label">Paid out-of-pocket</div>
              <div class="value" style="font-size:0.95rem">${UI.fmt.money(paid)}</div>
            </div>
            <div class="stat">
              <div class="label">Share of expenses</div>
              <div class="value" style="font-size:0.95rem">${UI.fmt.money(sh)}</div>
            </div>
            <div class="stat">
              <div class="label">Net</div>
              <div class="value" style="font-size:0.95rem">${UI.fmt.money(v)}</div>
            </div>
          </div>
          <div class="meta" style="color:var(--muted);font-size:0.8rem;margin-top:8px">
            ${UI.fmt.money(contrib)} (contribution)
            + ${UI.fmt.money(paid)} (paid)
            − ${UI.fmt.money(sh)} (share)
            = ${UI.fmt.money(v)}
          </div>
        </div>`;
    })
    .join("");

  // Transactions list.
  const txList = document.getElementById("tx-list");
  const empty = document.getElementById("empty-tx");
  txList.innerHTML = "";
  empty.hidden = txs.length > 0;
  txs.forEach((tx) => {
    const li = UI.el(`
      <li class="tx">
        <div class="who">
          ${UI.escapeHtml(UI.memberName(tx.from))}
          <span style="color:var(--muted);font-weight:400"> → </span>
          ${UI.escapeHtml(UI.memberName(tx.to))}
        </div>
        <div class="amount">${UI.fmt.money(tx.amount)}</div>
      </li>
    `);
    txList.appendChild(li);
  });

  // Payment info — surface payment numbers for everyone who should receive
  // money. With our sign convention, that's net > 0.
  const payInfo = document.getElementById("pay-info");
  const owedMembers = members.filter((m) => (balances[m.id] || 0) > 0.01);
  if (owedMembers.length === 0) {
    payInfo.innerHTML = `<div class="meta" style="color:var(--muted)">No payment info needed.</div>`;
    return;
  }
  payInfo.innerHTML = owedMembers
    .map((m) => {
      const buttons = [
        m.bkashNumber
          ? `<button class="btn btn-ghost" data-kind="Bkash" data-num="${UI.escapeHtml(
              m.bkashNumber
            )}">Copy Bkash</button>`
          : "",
        m.nagadNumber
          ? `<button class="btn btn-ghost" data-kind="Nagad" data-num="${UI.escapeHtml(
              m.nagadNumber
            )}">Copy Nagad</button>`
          : "",
        m.rocketNumber
          ? `<button class="btn btn-ghost" data-kind="Rocket" data-num="${UI.escapeHtml(
              m.rocketNumber
            )}">Copy Rocket</button>`
          : "",
      ]
        .filter(Boolean)
        .join("");
      const receive = balances[m.id] || 0;
      return `
        <div style="margin-bottom:12px">
          <div><strong>${UI.escapeHtml(m.name)}</strong> · should receive ${UI.fmt.money(
        receive
      )}</div>
          <div class="pay-row">${buttons || '<span class="meta" style="color:var(--muted)">No payment numbers saved</span>'}</div>
        </div>
      `;
    })
    .join("");

  payInfo.querySelectorAll("button[data-num]").forEach((btn) => {
    btn.addEventListener("click", () => UI.copyToClipboard(btn.dataset.num));
  });
}
