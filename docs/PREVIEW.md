# Preview the Tour Ledger UI (before any push)

The app is a static site — no build step.

## Run it

```bash
cd tour-expense-manager   # this folder
python3 -m http.server 8000
```

Then open in a browser (phone-width window looks best):

| Screen | URL |
| --- | --- |
| Welcome (create / join / sample) | `http://localhost:8000/` |
| Home dashboard (sample tour) | `http://localhost:8000/?demo=1&screen=home` |
| Expenses | `http://localhost:8000/?demo=1&screen=expenses` |
| Settlement | `http://localhost:8000/?demo=1&screen=settlement` |
| More (members, summary, backup) | `http://localhost:8000/?demo=1&screen=more` |
| Quick-add sheet open | `http://localhost:8000/?demo=1&add=1` |
| Members & invite code | `http://localhost:8000/?demo=1&members=1` |

`?demo=1` creates the sample Cox's Bazar tour once (4 members, wallet
advances, group + personal + custom-split expenses, one flagged
expense) and reuses it after that. Delete it anytime from
More → Tour settings → Delete this tour (admin).

## Things to try in the preview

1. Tap the big amber **+**: amount → category → Save. Under 10 seconds.
2. Add an "Only me" biscuit; check it in More → My summary, and that
   Settlement does not change.
3. More → Preview as another member: see their dashboard, and that
   they cannot edit your entries (only flag them).
4. More → Members & invite code: set limit 4, turn joining off/on.
5. Settlement: wallet leftover return lines, who pays whom, copy
   bKash number, Mark paid. Admin: Mark trip ended, then Reopen.
6. Turn on airplane mode / stop the server after first load: the app
   still opens and saves (local demo mode).

## Mode note

Without Firebase config the app is in **local demo mode** (badge on
Home says "Local demo"): everything works on one device, invite codes
join tours stored on that device. Group sync turns on after
[docs/FIREBASE-SETUP.md](FIREBASE-SETUP.md).
