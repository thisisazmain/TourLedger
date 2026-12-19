/**
 * Tour Ledger — pure money logic.
 * No DOM, no storage, no network: the same file runs in the browser
 * (window.TourMoney) and in Node tests (module.exports).
 *
 * Rules (spec v1):
 *  - Advance contributions go into the shared Tour Wallet.
 *  - Group expense: paid from wallet OR out-of-pocket by a member;
 *    split equally among participants, or by custom amounts.
 *  - Personal expense ("Only me"): excluded from group settlement,
 *    counted only in that person's own summary.
 *  - Net = contribution + out-of-pocket paid - share of group expenses.
 *  - Leftover = contributions - wallet expenses. Returned to
 *    contributors in proportion to what each gave, as its own line.
 *    (If the wallet overspent, the shortfall is shared the same way.)
 *  - After the wallet return, balances sum to zero and settle
 *    member-to-member with the minimum number of payments.
 */
(function (global) {
  "use strict";

  var EPSILON = 0.005;

  function round2(n) {
    var v = Math.round((Number(n) || 0) * 100) / 100;
    return v === 0 ? 0 : v; // avoid -0
  }

  /** Format BDT with Bangladeshi digit grouping: 1234567.5 -> ৳12,34,567.50 */
  function formatMoney(n) {
    var v = round2(n);
    var sign = v < 0 ? "-" : "";
    var fixed = Math.abs(v).toFixed(2);
    var parts = fixed.split(".");
    var whole = parts[0];
    var frac = parts[1];
    var grouped;
    if (whole.length <= 3) {
      grouped = whole;
    } else {
      var last3 = whole.slice(-3);
      var rest = whole.slice(0, -3);
      grouped =
        rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + last3;
    }
    return sign + "৳" + grouped + "." + frac;
  }

  /**
   * Shares for one group expense: { memberId: amount }.
   * Custom split amounts are used as given (the UI validates that they
   * add up to the expense total); otherwise equal split.
   */
  function expenseShares(expense) {
    var shares = {};
    var amount = Number(expense.amount) || 0;
    var participants = (expense.participants || []).filter(Boolean);
    if (amount <= 0 || participants.length === 0) return shares;
    if (expense.customSplit && typeof expense.customSplit === "object") {
      participants.forEach(function (id) {
        shares[id] = round2(expense.customSplit[id] || 0);
      });
      return shares;
    }
    var each = amount / participants.length;
    participants.forEach(function (id) {
      shares[id] = round2(each);
    });
    // Give the rounding remainder to the first participant so the
    // shares always add up to the expense total.
    var sum = participants.reduce(function (s, id) {
      return s + shares[id];
    }, 0);
    var diff = round2(amount - sum);
    if (diff !== 0) shares[participants[0]] = round2(shares[participants[0]] + diff);
    return shares;
  }

  /**
   * Full settlement for one tour.
   * input: { members, contributions, expenses, budget }
   *   member:       { id, ... }
   *   contribution: { memberId, amount }
   *   expense:      { amount, kind: 'group'|'personal',
   *                   payerType: 'wallet'|'member', payerMemberId,
   *                   participants: [ids], customSplit?: {id: amount},
   *                   ownerMemberId? (personal) }
   * Returns per-member breakdown, wallet summary, wallet return lines,
   * final balances (after return) and minimum payment transactions.
   */
  function computeSettlement(input) {
    var members = (input && input.members) || [];
    var contributions = (input && input.contributions) || [];
    var expenses = (input && input.expenses) || [];
    var budget = Number(input && input.budget) || 0;

    var per = {};
    members.forEach(function (m) {
      per[m.id] = {
        memberId: m.id,
        contribution: 0,
        paidOutOfPocket: 0,
        share: 0,
        personal: 0,
        net: 0,
        walletReturn: 0,
        final: 0, // + = should receive, - = should pay (after wallet return)
      };
    });

    var totalContributions = 0;
    contributions.forEach(function (c) {
      var amt = Number(c.amount) || 0;
      totalContributions += amt;
      if (per[c.memberId]) per[c.memberId].contribution += amt;
    });

    var walletExpenses = 0;
    var outOfPocketExpenses = 0;
    var personalExpenses = 0;
    expenses.forEach(function (e) {
      var amt = Number(e.amount) || 0;
      if (amt <= 0) return;
      if (e.kind === "personal") {
        personalExpenses += amt;
        var owner = e.ownerMemberId || e.payerMemberId;
        if (per[owner]) per[owner].personal += amt;
        return;
      }
      if (e.payerType === "member") {
        outOfPocketExpenses += amt;
        if (per[e.payerMemberId]) per[e.payerMemberId].paidOutOfPocket += amt;
      } else {
        walletExpenses += amt;
      }
      var shares = expenseShares(e);
      Object.keys(shares).forEach(function (id) {
        if (per[id]) per[id].share += shares[id];
      });
    });

    var leftover = round2(totalContributions - walletExpenses);

    members.forEach(function (m) {
      var p = per[m.id];
      p.contribution = round2(p.contribution);
      p.paidOutOfPocket = round2(p.paidOutOfPocket);
      p.share = round2(p.share);
      p.personal = round2(p.personal);
      p.net = round2(p.contribution + p.paidOutOfPocket - p.share);
    });

    // Wallet return: leftover back to contributors, proportional to
    // what each gave. If nobody contributed (or the wallet overspent
    // with no contributions), share it equally so balances still zero.
    var contributors = members.filter(function (m) {
      return per[m.id].contribution > 0;
    });
    if (Math.abs(leftover) > EPSILON && members.length > 0) {
      if (contributors.length > 0 && totalContributions > 0) {
        contributors.forEach(function (m) {
          per[m.id].walletReturn = round2(
            (leftover * per[m.id].contribution) / totalContributions
          );
        });
      } else {
        var eachShare = round2(leftover / members.length);
        members.forEach(function (m) {
          per[m.id].walletReturn = eachShare;
        });
      }
      // Rounding remainder to the largest contributor (or first member).
      var returned = members.reduce(function (s, m) {
        return s + per[m.id].walletReturn;
      }, 0);
      var diff = round2(leftover - returned);
      if (diff !== 0) {
        var target = (contributors[0] || members[0]).id;
        contributors.forEach(function (m) {
          if (per[m.id].contribution > per[target].contribution) target = m.id;
        });
        per[target].walletReturn = round2(per[target].walletReturn + diff);
      }
    }

    members.forEach(function (m) {
      var p = per[m.id];
      p.final = round2(p.net - p.walletReturn);
    });
    // Final balances must sum to zero; absorb any poisha remainder.
    var finalSum = members.reduce(function (s, m) {
      return s + per[m.id].final;
    }, 0);
    if (members.length > 0 && Math.abs(finalSum) > EPSILON) {
      var biggest = members[0].id;
      members.forEach(function (m) {
        if (Math.abs(per[m.id].final) > Math.abs(per[biggest].final)) biggest = m.id;
      });
      per[biggest].final = round2(per[biggest].final - finalSum);
    }

    // Minimum member-to-member payments (greedy largest-first).
    var creditors = [];
    var debtors = [];
    members.forEach(function (m) {
      var v = per[m.id].final;
      if (v > EPSILON) creditors.push({ id: m.id, amount: v });
      else if (v < -EPSILON) debtors.push({ id: m.id, amount: -v });
    });
    creditors.sort(function (a, b) { return b.amount - a.amount; });
    debtors.sort(function (a, b) { return b.amount - a.amount; });
    var transactions = [];
    var i = 0;
    var j = 0;
    while (i < debtors.length && j < creditors.length) {
      var pay = round2(Math.min(debtors[i].amount, creditors[j].amount));
      if (pay > EPSILON) {
        transactions.push({ from: debtors[i].id, to: creditors[j].id, amount: pay });
      }
      debtors[i].amount = round2(debtors[i].amount - pay);
      creditors[j].amount = round2(creditors[j].amount - pay);
      if (debtors[i].amount <= EPSILON) i++;
      if (creditors[j].amount <= EPSILON) j++;
    }

    var totalGroupExpenses = round2(walletExpenses + outOfPocketExpenses);
    return {
      perMember: per,
      wallet: {
        totalContributions: round2(totalContributions),
        walletExpenses: round2(walletExpenses),
        outOfPocketExpenses: round2(outOfPocketExpenses),
        personalExpenses: round2(personalExpenses),
        totalGroupExpenses: totalGroupExpenses,
        leftover: leftover,
        budget: budget,
        budgetUsedPct: budget > 0 ? Math.round((totalGroupExpenses / budget) * 100) : 0,
      },
      transactions: transactions,
    };
  }

  /** One person's summary: gave / share / personal / total cost / final. */
  function mySummary(settlement, memberId) {
    var p = settlement.perMember[memberId];
    if (!p) return null;
    return {
      contribution: p.contribution,
      paidOutOfPocket: p.paidOutOfPocket,
      share: p.share,
      personal: p.personal,
      totalTripCost: round2(p.share + p.personal),
      walletReturn: p.walletReturn,
      final: p.final, // + receive, - pay
    };
  }

  var api = {
    round2: round2,
    formatMoney: formatMoney,
    expenseShares: expenseShares,
    computeSettlement: computeSettlement,
    mySummary: mySummary,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.TourMoney = api;
})(typeof window !== "undefined" ? window : globalThis);
