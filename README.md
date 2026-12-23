# Tour Ledger — Group Trip Expense Tracker for BDT

**Group tour money, settled clearly.**

On a group tour, the money part always gets messy. Who paid for the bus? Who gave how much? At the end, who gets money back? I made Tour Ledger so nobody has to keep that হিসাব in their head or in a notebook.

Everyone in the group can add expenses offline on their own phone in seconds. When a phone comes online, it syncs to the whole group, so everyone can cross-check what was spent, by whom, and how much. At trip end, each person sees clearly how much they pay or get back — in BDT, leftover wallet money included. Free, and joining needs no account, just a 5-digit invite code.

**Live app: https://thisisazmain.github.io/TourLedger/**

Install it like an app: open the link on your phone, then
**Add to Home Screen** (Android Chrome: menu → Install app;
iPhone Safari: Share → Add to Home Screen). It opens full-screen,
works offline, and syncs to your group when you are back online.

<p align="center"><img src="docs/screenshots/tour-ledger-home.png" alt="Tour Ledger group trip expense dashboard in BDT" width="280"> <img src="docs/screenshots/tour-ledger-settlement.png" alt="Tour Ledger settlement showing who pays whom at trip end" width="280"></p>
<p align="center"><em>Sample demo data.</em></p>

## What it does

- **Quick-add in under 10 seconds** — big + button, amount first,
  tap a category, Save. Only amount + category required; smart
  defaults for payer, split, and date.
- **Join with a 5-digit invite code** — no account, no password.
  Admin sets a member limit, can turn joining off, regenerate the
  code, and remove members.
- **Optional Google sign-in** — guest mode is the default; signing
  in with Google is only for people who want their tours to follow
  them to any phone. Guest tours carry over when you sign in.
- **Shared Tour Wallet** — advance contributions, wallet or
  out-of-pocket expenses, equal or custom splits.
- **"Only me" personal expenses** — recorded in your own summary,
  never split, never in group settlement.
- **Cross-checking** — every entry shows who added/edited it; anyone
  can flag "Check this"; full activity history. Edit/delete only your
  own entries; admin can fix anything.
- **Clear settlement** — leftover wallet money returns to the members
  who gave it (proportionally, as its own line), then minimum
  who-pays-whom payments with bKash/Nagad/Rocket copy buttons and
  mark-paid. Admin marks the trip ended if needed; reopening allowed.
- **My Summary** — I gave, my share, only-me spending, my total trip
  cost, my final pay/get-back.
- **Offline-first PWA** — installable on Android/iPhone home screen,
  relative paths (GitHub Pages subpath safe), backup export/import.

## How the money works

1. Members give advance money into the shared Tour Wallet.
2. Group expenses are paid from the wallet or out-of-pocket, split
   equally (or by custom amounts) among participants.
3. Net = contribution + out-of-pocket paid − share.
4. Leftover wallet money returns to contributors in proportion to
   what each gave; the rest settles member-to-member with the minimum
   number of payments.

Money logic is a pure module (`js/money.js`) with Node tests:
`node tests/money.test.js`.

## Privacy

No login required — guest mode is the default, Google sign-in is
optional. In local demo mode all data stays on your device.
With group sync enabled, tour data lives in the owner's free Firebase
project and is visible only to that tour's members (security rules in
`firestore.rules`). The invite code is like a house key — share it
only with your group. Payment numbers are optional.

## Run it locally

```bash
python3 -m http.server 8000
# open http://localhost:8000/?demo=1  for the sample tour
```

## Tech

Plain HTML, CSS, and JavaScript — no build step. `js/money.js` (pure
settlement logic), `js/store.js` (local/Firebase data layer),
`js/app.js` (UI). Firebase modular SDK is loaded from Google's CDN
only when a config is present in `js/firebase-config.js`.

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md).

## FAQ

**Does Tour Ledger work offline?**
Yes. Anyone in the group can add expenses offline on their own phone; everything syncs to the group when they come back online.

**Do my friends need an account?**
No. They join with a 5-digit invite code as guests. Google sign-in is optional, only to keep tours across phones.

**How do we know who pays whom at the end?**
The Settlement screen shows each person's final amount — who pays, who gets back — including leftover wallet money returned to contributors.

**Is it free?**
Yes, completely free.

**অফলাইনে কি খরচ যোগ করা যাবে?**
হ্যাঁ — অফলাইনে যোগ করুন, অনলাইনে এলেই গ্রুপের সাথে sync হয়ে যাবে।

## License

[MIT](LICENSE) © Azmain Abdur Siddiky

Made by [thisisazmain](https://github.com/thisisazmain).
