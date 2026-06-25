/**
 * Data Models for Tour Expense Manager
 *
 * Version 1 uses LocalStorage. The shapes here are intentionally close to
 * what a Firestore document would look like so that future versions can swap
 * the storage layer (js/storage.js) for Firebase without changing page code.
 *
 * Conventions:
 *   - ids are short random strings (generateId in storage.js)
 *   - money values are stored as numbers (not strings) in BDT (Taka)
 *   - dates are stored as ISO 8601 strings (YYYY-MM-DD or full ISO timestamp)
 */

/**
 * Tour
 *  id              string  unique identifier
 *  name            string  display name of the tour
 *  destination     string  where the group is going
 *  startDate       string  ISO date "YYYY-MM-DD"
 *  endDate         string  ISO date "YYYY-MM-DD"
 *  expectedBudget  number  planned budget in BDT
 *  createdAt       string  ISO timestamp
 */
function newTour(input) {
  return {
    id: input.id || null,
    name: input.name || "",
    destination: input.destination || "",
    startDate: input.startDate || "",
    endDate: input.endDate || "",
    expectedBudget: Number(input.expectedBudget) || 0,
    createdAt: input.createdAt || new Date().toISOString(),
  };
}

/**
 * Member
 *  tourId        string  id of the tour this member belongs to
 *  name          string  display name
 *  phone         string  contact number (optional)
 *  bkashNumber   string  Bkash mobile wallet number (for settlement)
 *  nagadNumber   string  Nagad mobile wallet number
 *  rocketNumber  string  Rocket (DBBL) mobile wallet number
 */
function newMember(input) {
  return {
    id: input.id || null,
    tourId: input.tourId || null,
    name: input.name || "",
    phone: input.phone || "",
    bkashNumber: input.bkashNumber || "",
    nagadNumber: input.nagadNumber || "",
    rocketNumber: input.rocketNumber || "",
  };
}

/**
 * Advance Contribution
 * Money added to the shared tour wallet BEFORE expenses happen.
 * This increases the tour wallet balance.
 *
 *  id        string  unique identifier
 *  tourId    string  tour this contribution belongs to
 *  memberId  string  who contributed
 *  amount    number  BDT
 *  date      string  ISO date
 *  note      string  optional note
 */
function newContribution(input) {
  return {
    id: input.id || null,
    tourId: input.tourId || null,
    memberId: input.memberId || null,
    amount: Number(input.amount) || 0,
    date: input.date || new Date().toISOString().slice(0, 10),
    note: input.note || "",
  };
}

/**
 * Expense
 *  id               string  unique identifier
 *  tourId           string  tour this expense belongs to
 *  title            string  short description (e.g. "Hotel night 1")
 *  amount           number  total BDT spent
 *  category         string  one of EXPENSE_CATEGORIES
 *  paidBy           string  memberId of the person who actually paid, OR
 *                            null when paidFromWallet is true.
 *  paidFromWallet   bool    true (default) => paid from the shared Tour
 *                                    Wallet. Wallet balance is reduced by
 *                                    this expense's amount. paidBy is just
 *                                    attribution and is set to null in new
 *                                    records.
 *                           false => paid out-of-pocket by `paidBy`; that
 *                                    member is owed by the group.
 *  date             string  ISO date
 *  notes            string  optional
 *  participants     string[] list of memberIds who share this expense
 */
const EXPENSE_CATEGORIES = [
  "Transport",
  "Food",
  "Hotel",
  "Tickets",
  "Shopping",
  "Emergency",
  "Other",
];

function newExpense(input) {
  return {
    id: input.id || null,
    tourId: input.tourId || null,
    title: input.title || "",
    amount: Number(input.amount) || 0,
    category: input.category || "Other",
    paidBy: input.paidBy || null,
    // Default to true so existing/new expenses keep the wallet model.
    // Users can toggle to "paid out-of-pocket" when someone fronts cash.
    paidFromWallet: input.paidFromWallet !== false,
    date: input.date || new Date().toISOString().slice(0, 10),
    notes: input.notes || "",
    participants: Array.isArray(input.participants) ? input.participants : [],
  };
}

// Expose to the rest of the app. We use window.* instead of ES modules to
// keep the project beginner-friendly (no bundler, no import statements).
window.Models = {
  newTour,
  newMember,
  newContribution,
  newExpense,
  EXPENSE_CATEGORIES,
};
