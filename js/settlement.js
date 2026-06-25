/**
 * Settlement Engine — Tour Wallet model
 *
 * Mental model:
 *
 *   1. Members deposit money into a shared Tour Wallet (Contributions).
 *   2. Expenses can be paid EITHER from the wallet OR out-of-pocket by a
 *      member. Wallet-paid expenses are funded by the pooled contributions;
 *      out-of-pocket expenses are funded by the named member and that
 *      member is owed by the group.
 *   3. Every expense is split equally among its Participants. Each
 *      participant owes their share, regardless of who actually paid.
 *
 * Per-member net balance:
 *
 *   net = (contribution + outOfPocketPaid) − share
 *
 *   net >  0  ->  the group owes them money (they should RECEIVE)
 *   net <  0  ->  they owe the group money
 *
 * The wallet's remaining cash (= total contributions − wallet expenses) is
 * NOT distributed; it just sits in the pot. It is absorbed into the positive
 * net of whoever contributed the excess. As a result, the sum of every
 * member's net equals the wallet remaining (proof in the verify section of
 * the plan file).
 *
 * Settlement is the standard minimum-cash-flow heuristic: greedily match the
 * largest creditor with the largest debtor.
 */

const EPSILON = 0.01; // treat anything below 1 poisha as zero

/**
 * Compute net balance for every member of a tour.
 *
 * Sign convention (used everywhere in the UI):
 *   net > 0  ->  should receive money
 *   net < 0  ->  owes money
 *
 * Returns: { [memberId]: number }
 */
function computeNetBalances(tourId) {
  return computeBalanceBreakdown(tourId).net;
}

/**
 * Per-member breakdown. Used by the settlement page so the user can verify
 * the math themselves.
 *
 * Returns:
 *   {
 *     net:          { memberId -> number },  // signed: + = receive, − = owe
 *     contribution: { memberId -> number },  // money they put INTO the wallet
 *     paid:         { memberId -> number },  // expenses they paid out-of-pocket
 *     share:        { memberId -> number },  // total of their share of expenses
 *   }
 */
function computeBalanceBreakdown(tourId) {
  const members = Storage.getMembers(tourId);
  const contributions = Storage.getContributions(tourId);
  const expenses = Storage.getExpenses(tourId);

  const contribution = {};
  const paid = {};
  const share = {};
  members.forEach((m) => {
    contribution[m.id] = 0;
    paid[m.id] = 0;
    share[m.id] = 0;
  });

  contributions.forEach((c) => {
    if (contribution[c.memberId] !== undefined) {
      contribution[c.memberId] += Number(c.amount) || 0;
    }
  });

  expenses.forEach((expense) => {
    const amount = Number(expense.amount) || 0;
    const participants = (expense.participants || []).filter(
      (pid) => share[pid] !== undefined
    );
    if (amount <= 0 || participants.length === 0) return;

    // Out-of-pocket: the named member fronted the cash and is owed by the
    // group. Wallet-paid expenses are funded by pooled contributions, so
    // they don't credit any individual.
    const fromWallet = expense.paidFromWallet !== false;
    if (!fromWallet && paid[expense.paidBy] !== undefined) {
      paid[expense.paidBy] += amount;
    }

    const s = amount / participants.length;
    participants.forEach((pid) => {
      share[pid] += s;
    });
  });

  // Net = (contribution + paid) − share
  //   Positive -> they should receive
  //   Negative -> they owe
  const net = {};
  members.forEach((m) => {
    net[m.id] = round2(
      contribution[m.id] + paid[m.id] - share[m.id]
    );
    contribution[m.id] = round2(contribution[m.id]);
    paid[m.id] = round2(paid[m.id]);
    share[m.id] = round2(share[m.id]);
  });

  return { net, contribution, paid, share };
}

/**
 * Round to 2 decimal places. Used everywhere we display currency so we
 * don't show 33.333333333.
 */
function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Generate the minimum-cash-flow settlement.
 *
 * Net convention (matches computeNetBalances):
 *   net > 0  ->  should receive
 *   net < 0  ->  owes
 *
 * Returns an array of { from: memberId, to: memberId, amount: number }.
 */
function computeSettlement(tourId) {
  const raw = computeNetBalances(tourId);
  const creditors = []; // people who should receive money (net > 0)
  const debtors = []; // people who owe money (net < 0)

  Object.keys(raw).forEach((id) => {
    const v = round2(raw[id]);
    if (v > EPSILON) creditors.push({ id, amount: v });
    else if (v < -EPSILON) debtors.push({ id, amount: -v }); // store positive
  });

  // Sort largest first — match biggest debtor with biggest creditor first.
  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.amount - a.amount);

  const transactions = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amount, creditors[j].amount);
    if (pay > EPSILON) {
      transactions.push({
        from: debtors[i].id,
        to: creditors[j].id,
        amount: round2(pay),
      });
    }
    debtors[i].amount = round2(debtors[i].amount - pay);
    creditors[j].amount = round2(creditors[j].amount - pay);
    if (debtors[i].amount < EPSILON) i++;
    if (creditors[j].amount < EPSILON) j++;
  }

  return transactions;
}

/**
 * Wallet summary used on the dashboard and the export page.
 *
 * Returns:
 *   totalContributions  total deposited into the wallet
 *   walletExpenses      expenses paid from the wallet (deduct from pot)
 *   outOfPocketExpenses expenses paid directly by a member
 *   totalExpenses       wallet + out-of-pocket (for budget tracking)
 *   remaining           totalContributions − walletExpenses (Rule 6)
 *   budgetUsagePct      totalExpenses / expectedBudget, rounded
 */
function computeWallet(tourId) {
  const tour = Storage.getTour(tourId);
  const contributions = Storage.getContributions(tourId);
  const expenses = Storage.getExpenses(tourId);

  const totalContributions = contributions.reduce(
    (s, c) => s + (Number(c.amount) || 0),
    0
  );

  let walletExpenses = 0;
  let outOfPocketExpenses = 0;
  expenses.forEach((e) => {
    const amt = Number(e.amount) || 0;
    if (e.paidFromWallet !== false) walletExpenses += amt;
    else outOfPocketExpenses += amt;
  });

  const totalExpenses = round2(walletExpenses + outOfPocketExpenses);
  const remaining = round2(totalContributions - walletExpenses);

  const budget = Number(tour && tour.expectedBudget) || 0;
  const budgetUsagePct =
    budget > 0 ? Math.round((totalExpenses / budget) * 100) : 0;

  return {
    totalContributions: round2(totalContributions),
    walletExpenses: round2(walletExpenses),
    outOfPocketExpenses: round2(outOfPocketExpenses),
    totalExpenses,
    remaining,
    budgetUsagePct,
  };
}

window.Settlement = {
  computeNetBalances,
  computeBalanceBreakdown,
  computeSettlement,
  computeWallet,
};
