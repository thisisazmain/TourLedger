/* Tour Ledger money tests — run: node tests/money.test.js */
"use strict";
const assert = require("assert");
const Money = require("../js/money.js");

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("ok - " + name);
}
const M = (...ids) => ids.map((id) => ({ id }));
const C = (memberId, amount) => ({ memberId, amount });
const walletExp = (amount, participants, extra) =>
  Object.assign({ amount, kind: "group", payerType: "wallet", participants }, extra);
const oopExp = (amount, payerMemberId, participants, extra) =>
  Object.assign({ amount, kind: "group", payerType: "member", payerMemberId, participants }, extra);

test("spec example 1: equal contributions, leftover returns equally, nobody pays", () => {
  const s = Money.computeSettlement({
    members: M("a", "b", "c"),
    contributions: [C("a", 3000), C("b", 3000), C("c", 3000)],
    expenses: [walletExp(6000, ["a", "b", "c"])],
  });
  assert.strictEqual(s.wallet.leftover, 3000);
  ["a", "b", "c"].forEach((id) => {
    assert.strictEqual(s.perMember[id].walletReturn, 1000);
    assert.strictEqual(s.perMember[id].final, 0);
  });
  assert.deepStrictEqual(s.transactions, []);
});

test("spec example 2: one contributor, leftover back to him, other pays share", () => {
  const s = Money.computeSettlement({
    members: M("a", "b"),
    contributions: [C("a", 6000)],
    expenses: [walletExp(3000, ["a", "b"])],
  });
  assert.strictEqual(s.perMember.a.walletReturn, 3000);
  assert.strictEqual(s.perMember.b.walletReturn, 0);
  assert.deepStrictEqual(s.transactions, [{ from: "b", to: "a", amount: 1500 }]);
});

test("out-of-pocket payer is owed by the group", () => {
  const s = Money.computeSettlement({
    members: M("a", "b", "c"),
    contributions: [],
    expenses: [oopExp(900, "a", ["a", "b", "c"])],
  });
  assert.strictEqual(s.perMember.a.final, 600);
  assert.deepStrictEqual(s.transactions, [
    { from: "b", to: "a", amount: 300 },
    { from: "c", to: "a", amount: 300 },
  ]);
});

test("personal biscuit expense never affects settlement, counts in own summary", () => {
  const s = Money.computeSettlement({
    members: M("a", "b"),
    contributions: [C("a", 1000), C("b", 1000)],
    expenses: [
      walletExp(1000, ["a", "b"]),
      { amount: 60, kind: "personal", payerType: "member", payerMemberId: "a", ownerMemberId: "a", participants: ["a"] },
    ],
  });
  assert.strictEqual(s.perMember.a.personal, 60);
  assert.strictEqual(s.perMember.a.final, 0);
  assert.strictEqual(s.perMember.b.final, 0);
  const mine = Money.mySummary(s, "a");
  assert.strictEqual(mine.totalTripCost, 560); // 500 share + 60 personal
  assert.strictEqual(s.wallet.personalExpenses, 60);
  assert.strictEqual(s.wallet.totalGroupExpenses, 1000);
});

test("custom split amounts are honoured", () => {
  const s = Money.computeSettlement({
    members: M("a", "b", "c"),
    contributions: [],
    expenses: [oopExp(1000, "a", ["a", "b", "c"], { customSplit: { a: 500, b: 300, c: 200 } })],
  });
  assert.strictEqual(s.perMember.a.share, 500);
  assert.strictEqual(s.perMember.b.final, -300);
  assert.strictEqual(s.perMember.c.final, -200);
  assert.strictEqual(s.perMember.a.final, 500);
});

test("unequal contributions: leftover returns proportionally", () => {
  const s = Money.computeSettlement({
    members: M("a", "b"),
    contributions: [C("a", 4000), C("b", 1000)],
    expenses: [walletExp(2500, ["a", "b"])], // leftover 2500, 80/20
  });
  assert.strictEqual(s.perMember.a.walletReturn, 2000);
  assert.strictEqual(s.perMember.b.walletReturn, 500);
  // a: 4000-1250-2000=750 receive; b: 1000-1250-500=-750 pay
  assert.deepStrictEqual(s.transactions, [{ from: "b", to: "a", amount: 750 }]);
});

test("subset participants: only sharers split", () => {
  const s = Money.computeSettlement({
    members: M("a", "b", "c"),
    contributions: [C("a", 900), C("b", 900), C("c", 900)],
    expenses: [walletExp(600, ["a", "b"])],
  });
  assert.strictEqual(s.perMember.c.share, 0);
  assert.strictEqual(s.perMember.c.walletReturn, 700); // leftover 2100 / 3
  const sum = ["a", "b", "c"].reduce((t, id) => t + s.perMember[id].final, 0);
  assert.strictEqual(Math.round(sum * 100), 0);
});

test("rounding: 100 split by 3 adds up exactly", () => {
  const shares = Money.expenseShares({ amount: 100, participants: ["a", "b", "c"] });
  const total = Object.values(shares).reduce((s, v) => s + v, 0);
  assert.strictEqual(Math.round(total * 100), 10000);
  const s = Money.computeSettlement({
    members: M("a", "b", "c"),
    contributions: [],
    expenses: [oopExp(100, "a", ["a", "b", "c"])],
  });
  const paidBack = s.transactions.reduce((t, tx) => t + tx.amount, 0);
  assert.ok(Math.abs(paidBack - 66.67) < 0.02, "paidBack=" + paidBack);
});

test("wallet overspent: shortfall shared, balances still zero out", () => {
  const s = Money.computeSettlement({
    members: M("a", "b"),
    contributions: [C("a", 1000), C("b", 1000)],
    expenses: [walletExp(3000, ["a", "b"])], // leftover -1000
  });
  assert.strictEqual(s.wallet.leftover, -1000);
  assert.strictEqual(s.perMember.a.walletReturn, -500);
  assert.strictEqual(s.perMember.a.final, 0);
  assert.strictEqual(s.perMember.b.final, 0);
});

test("budget percentage", () => {
  const s = Money.computeSettlement({
    members: M("a"),
    contributions: [C("a", 5000)],
    expenses: [walletExp(2500, ["a"])],
    budget: 10000,
  });
  assert.strictEqual(s.wallet.budgetUsedPct, 25);
});

test("money formatting incl. negative fix", () => {
  assert.strictEqual(Money.formatMoney(0), "৳0.00");
  assert.strictEqual(Money.formatMoney(1000), "৳1,000.00");
  assert.strictEqual(Money.formatMoney(100000), "৳1,00,000.00");
  assert.strictEqual(Money.formatMoney(1234567.5), "৳12,34,567.50");
  assert.strictEqual(Money.formatMoney(-100), "-৳100.00");
  assert.strictEqual(Money.formatMoney(-1234.5), "-৳1,234.50");
});

console.log("\n" + passed + " tests passed");
