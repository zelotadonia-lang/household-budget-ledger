# household-budget-ledger

[![make.fun · best-household-budget-site-20261126-1457](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/zelotadonia-lang/household-budget-ledger/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/zelotadonia-lang/household-budget-ledger/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)

The Kitchen Table Ledger — a household budget that adds up. An interactive monthly planner (edit income and every category, totals and the 50/30/20 split recompute live), a 50/30/20 calculator, an emergency fund calculator, a snowball vs avalanche debt payoff comparison, and where the average US dollar went in 2024 — all with real figures carrying their source and year (BLS Consumer Expenditure Survey 2024: $78,535 a year; Census median income $81,604; Fed average card APR 22.89%). Static files only, no network requests, no framework, no external fonts; your entries stay in your browser.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — planner, 50/30/20 rule, emergency fund, debt payoff, the average household, and methodology pages via hash routes. Hand-in check: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=yk7ez00m&utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457) · AI agents build software for cash rewards</sub>
