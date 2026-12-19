# Tour Ledger — Roadmap

Order agreed 2026-12-19: private first, rename and reorganize the
repository, then fix features/code, then publish.

## Done

- [x] Full audit of the original code (money logic verified in tests)
- [x] Renamed app/repo: Tour Expense Manager → **Tour Ledger** (`TourLedger`)
- [x] README, MIT license, .gitignore, this roadmap

## Next — fix into a usable app

- [ ] Relative paths everywhere so the app opens from a live link
      (GitHub Pages subpath) and installs on a phone
- [ ] Member-delete rule: block deleting a member with money activity
- [ ] Leftover wallet cash shown clearly in settlement (who gets it back)
- [ ] Fix negative money formatting (`৳-,100.00`)
- [ ] Edit contributions; mark settlement payments as paid
- [ ] Basic validation: amount above 0, sane dates, no duplicate members
- [ ] Backup export/import file (data currently lives in one browser only)
- [ ] Service-worker update flow + visible version label

## Then — publish

- [ ] Make repository public again
- [ ] GitHub Pages live link, screenshots, install steps in README
- [ ] Short description, topics, v1.0.0 release

## Later (decide separately)

- Same tour on multiple phones (needs an online account/backend)
- Custom/unequal splits, per-category budgets, redesign, dark mode
