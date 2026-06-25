/**
 * LocalStorage layer for Tour Expense Manager.
 *
 * The whole point of this module is to keep page code from touching
 * localStorage directly. If we later swap to Firebase, we replace THIS file
 * (and only this file) and the rest of the app keeps working.
 *
 * Data is stored as a single JSON blob under one key, with separate arrays
 * for each collection. This matches how Firestore subcollections would be
 * structured and keeps reads/writes atomic.
 */

const STORAGE_KEY = "tourExpenseManager.v1";

/**
 * Internal: read the whole DB blob. Always returns a valid shape.
 */
function readDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyDb();
    const parsed = JSON.parse(raw);
    // Defensive: ensure all collections exist even if blob is partial.
    return Object.assign(emptyDb(), parsed);
  } catch (err) {
    console.warn("LocalStorage read failed, resetting.", err);
    return emptyDb();
  }
}

function emptyDb() {
  return {
    tours: [],
    members: [],
    contributions: [],
    expenses: [],
    activity: [],
  };
}

/**
 * Internal: write the whole DB blob in one shot. Simpler than diffing.
 */
function writeDb(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

/**
 * Generate a short random id. Good enough for client-only data.
 * Not cryptographic — just unique enough within one device.
 */
function generateId() {
  return (
    Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
  );
}

/* ---------- Tours ---------- */

function getTours() {
  return readDb().tours;
}

function getTour(id) {
  return readDb().tours.find((t) => t.id === id) || null;
}

function saveTour(tour) {
  const db = readDb();
  if (!tour.id) tour.id = generateId();
  const idx = db.tours.findIndex((t) => t.id === tour.id);
  if (idx >= 0) db.tours[idx] = tour;
  else db.tours.push(tour);
  writeDb(db);
  return tour;
}

function deleteTour(id) {
  const db = readDb();
  db.tours = db.tours.filter((t) => t.id !== id);
  // Cascade delete: removing a tour removes all related data.
  db.members = db.members.filter((m) => m.tourId !== id);
  db.contributions = db.contributions.filter((c) => c.tourId !== id);
  db.expenses = db.expenses.filter((e) => e.tourId !== id);
  db.activity = db.activity.filter((a) => a.tourId !== id);
  writeDb(db);
}

/* ---------- Members ---------- */

function getMembers(tourId) {
  return readDb().members.filter((m) => m.tourId === tourId);
}

function getMember(id) {
  return readDb().members.find((m) => m.id === id) || null;
}

function saveMember(member) {
  const db = readDb();
  if (!member.id) member.id = generateId();
  const idx = db.members.findIndex((m) => m.id === member.id);
  if (idx >= 0) db.members[idx] = member;
  else db.members.push(member);
  writeDb(db);
  return member;
}

function deleteMember(id) {
  const db = readDb();
  db.members = db.members.filter((m) => m.id !== id);
  // Also strip this member out of expense.participants and paidBy
  // so settlement math stays consistent.
  db.expenses = db.expenses.map((e) => ({
    ...e,
    participants: e.participants.filter((pid) => pid !== id),
    paidBy: e.paidBy === id ? null : e.paidBy,
  }));
  writeDb(db);
}

/* ---------- Contributions ---------- */

function getContributions(tourId) {
  return readDb().contributions.filter((c) => c.tourId === tourId);
}

function saveContribution(contribution) {
  const db = readDb();
  if (!contribution.id) contribution.id = generateId();
  const idx = db.contributions.findIndex((c) => c.id === contribution.id);
  if (idx >= 0) db.contributions[idx] = contribution;
  else db.contributions.push(contribution);
  writeDb(db);
  return contribution;
}

function deleteContribution(id) {
  const db = readDb();
  db.contributions = db.contributions.filter((c) => c.id !== id);
  writeDb(db);
}

/* ---------- Expenses ---------- */

function getExpenses(tourId) {
  return readDb().expenses.filter((e) => e.tourId === tourId);
}

function getExpense(id) {
  return readDb().expenses.find((e) => e.id === id) || null;
}

function saveExpense(expense) {
  const db = readDb();
  if (!expense.id) expense.id = generateId();
  const idx = db.expenses.findIndex((e) => e.id === expense.id);
  if (idx >= 0) db.expenses[idx] = expense;
  else db.expenses.push(expense);
  writeDb(db);
  return expense;
}

function deleteExpense(id) {
  const db = readDb();
  db.expenses = db.expenses.filter((e) => e.id !== id);
  writeDb(db);
}

/* ---------- Activity log ---------- */

function getActivity(tourId) {
  return readDb()
    .activity.filter((a) => a.tourId === tourId)
    .sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));
}

function logActivity(tourId, type, message) {
  const db = readDb();
  db.activity.push({
    id: generateId(),
    tourId,
    type, // "tour" | "member" | "contribution" | "expense"
    message,
    timestamp: new Date().toISOString(),
  });
  // Keep the log bounded — no need to grow forever.
  if (db.activity.length > 500) {
    db.activity = db.activity.slice(-500);
  }
  writeDb(db);
}

/* ---------- Misc ---------- */

/**
 * Used by the export-summary feature. Returns everything for one tour.
 */
function getTourBundle(tourId) {
  const db = readDb();
  return {
    tour: db.tours.find((t) => t.id === tourId) || null,
    members: db.members.filter((m) => m.tourId === tourId),
    contributions: db.contributions.filter((c) => c.tourId === tourId),
    expenses: db.expenses.filter((e) => e.tourId === tourId),
  };
}

window.Storage = {
  getTours,
  getTour,
  saveTour,
  deleteTour,
  getMembers,
  getMember,
  saveMember,
  deleteMember,
  getContributions,
  saveContribution,
  deleteContribution,
  getExpenses,
  getExpense,
  saveExpense,
  deleteExpense,
  getActivity,
  logActivity,
  getTourBundle,
  generateId,
};
