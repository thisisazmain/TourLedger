# Tour Ledger — Roadmap

Order agreed 2026-12-19: private first, rename/reorganize, understand
and finalize the spec, build, show the UI before pushing, then publish.
Spec: offline-first group app, so easy it never feels like work.

## Done

- [x] Full audit of the original code (money logic verified in tests)
- [x] Renamed app/repo: Tour Expense Manager → **Tour Ledger** (`TourLedger`), repo private
- [x] README, MIT license, .gitignore, this roadmap
- [x] Spec v1 finalized with owner (invite code, permissions,
      cross-check flags, member limit, trip-end by admin, custom
      splits, personal expenses, leftover return, English, redesign)
- [x] **v1.0.0-dev UI preview build (local, not pushed):**
  - [x] Professional redesign, bottom nav Home/Expenses/+/Settlement/More
  - [x] Quick-add <10s, amount first, category chips, Group/Only-me,
        smart defaults, undo toast
  - [x] Relative paths everywhere (GitHub Pages subpath safe),
        installable PWA, offline service worker, version label
  - [x] Tours, 5-digit invite code join, member limit + joining
        on/off, regenerate code, remove member (money records kept)
  - [x] Contributions add/edit, expenses group/personal/custom split,
        edit/delete own only (admin any), who added/edited, flags
  - [x] Dashboard, My Summary, settlement with proportional leftover
        return, copy payment numbers, mark paid, end/reopen trip
  - [x] Money module + 11 Node tests passing
  - [x] Sample Cox's Bazar tour for preview (`?demo=1`)
  - [x] Firebase sync code + `firestore.rules` + setup guide
        (unproven until a real Firebase project is connected)

## Next

- [ ] Owner reviews UI preview; design/feature corrections
- [ ] Owner creates free Firebase project (docs/FIREBASE-SETUP.md),
      paste config, publish rules
- [ ] Two-device offline→online sync proof; fix what it reveals
- [ ] Push to private repo (only after owner sees UI)

## Then — publish

- [ ] Make repository public again
- [ ] GitHub Pages live link, screenshots, install steps in README
- [ ] Short description, topics, v1.0.0 release

## Later (decide separately)

- Receipt photos, itinerary/checklist, per-category budgets,
  Bangla language, dark mode, multi-currency, store listings
