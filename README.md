# Tour Ledger

**Group tour money, settled clearly.**

Tour Ledger is a free, offline-first web app (PWA) for managing a small
group's tour budget in Bangladeshi Taka (BDT): who contributed to the
shared wallet, what was spent, who shared each expense, and exactly who
pays whom at the end.

> Status: private development. The app is being fixed and finished before
> its first public release. There is no public live link yet.

## What it does

- Create tours with destination, dates, and an expected budget
- Add members with phone and bKash / Nagad / Rocket numbers
- Record advance contributions into a shared Tour Wallet
- Record expenses by category, paid from the wallet or out-of-pocket by
  a member, split equally among the members who shared them
- Dashboard with wallet balance, budget-used bar, and recent expenses
- Settlement page showing the full math for every member
  (contribution + paid − share = net) and the minimum who-pays-whom list
- Activity timeline and a printable tour summary
- Works offline after the first load; installable on a phone home screen

## How the money works

1. Members deposit money into the shared Tour Wallet (contributions).
2. Each expense is paid either from the wallet or out-of-pocket by one
   member, and split equally among its participants.
3. Net balance per member = contribution + out-of-pocket paid − share.
   Positive means they should receive money; negative means they owe.

## Privacy

All data stays on your own device (browser local storage). There is no
account, no server, and nothing is uploaded anywhere.

## Run it locally

Serve this folder with any static file server, for example:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

## Tech

Plain HTML, CSS, and JavaScript — no build step, no dependencies.
`js/` holds the data models, storage layer, settlement engine, and shared
UI helpers; `pages/` holds one HTML/JS pair per screen.

## Roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md).

## License

[MIT](LICENSE) © Azmain Abdur Siddiky
