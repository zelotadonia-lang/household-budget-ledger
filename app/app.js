// The Kitchen Table Ledger — router, budget planner and calculators.
// All state lives in the page and in localStorage; nothing is sent
// anywhere. Amounts are monthly US dollars unless a page says otherwise.

'use strict';

const STORE_KEY = 'ktl-planner-v1';
const PLANNER_KINDS = ['needs', 'wants'];

// ---- planner state -------------------------------------------------------

function defaultPlanner() {
  return { income: RIVERA.income, amounts: { ...RIVERA.amounts }, custom: [] };
}

function loadPlanner() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return defaultPlanner();
    const saved = JSON.parse(raw);
    const state = defaultPlanner();
    if (typeof saved.income === 'number' && saved.income >= 0) state.income = saved.income;
    if (saved.amounts) {
      for (const row of PLANNER_ROWS) {
        if (typeof saved.amounts[row.id] === 'number' && saved.amounts[row.id] >= 0) {
          state.amounts[row.id] = saved.amounts[row.id];
        }
      }
    }
    if (Array.isArray(saved.custom)) {
      state.custom = saved.custom
        .filter((c) => c && typeof c.name === 'string' && c.name.trim())
        .slice(0, 12)
        .map((c, i) => ({
          id: 'custom' + i,
          name: c.name.trim().slice(0, 40),
          kind: c.kind === 'wants' ? 'wants' : 'needs',
          amount: Math.max(0, Number(c.amount) || 0),
        }));
    }
    return state;
  } catch {
    return defaultPlanner();
  }
}

function savePlanner() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(planner));
  } catch {
    // Private mode or storage full: the page still works for this visit.
  }
}

let planner = loadPlanner();

function plannerRows() {
  return PLANNER_ROWS.map((row) => ({
    id: row.id, name: row.name, kind: row.kind, amount: planner.amounts[row.id], custom: false,
  })).concat(planner.custom.map((c) => ({
    id: c.id, name: c.name, kind: c.kind, amount: c.amount, custom: true,
  })));
}

function plannerTotals() {
  let needs = 0, wants = 0;
  for (const row of plannerRows()) {
    if (row.kind === 'needs') needs += row.amount;
    else wants += row.amount;
  }
  const spent = needs + wants;
  return { needs, wants, spent, left: planner.income - spent };
}

function loadPreset(preset) {
  planner.income = preset.income;
  planner.amounts = { ...preset.amounts };
  planner.custom = [];
  savePlanner();
  render();
}

// ---- debt payoff simulation ---------------------------------------------

function simulatePayoff(debts, extra, strategy) {
  const open = debts
    .filter((d) => d.balance > 0 && d.apr >= 0 && d.minimum > 0)
    .map((d) => ({ name: d.name, balance: d.balance, apr: d.apr, minimum: d.minimum }));
  if (open.length === 0) return { months: 0, interest: 0, order: [], never: false };
  const order = [...open].sort((a, b) =>
    strategy === 'avalanche' ? b.apr - a.apr : a.balance - b.balance
  ).map((d) => d.name);
  let months = 0;
  let interest = 0;
  while (open.some((d) => d.balance > 0.005) && months < 600) {
    months += 1;
    for (const d of open) {
      if (d.balance <= 0) continue;
      const charge = d.balance * d.apr / 1200;
      d.balance += charge;
      interest += charge;
    }
    let pool = extra;
    for (const d of open) {
      if (d.balance <= 0) {
        pool += d.minimum; // a paid-off debt's minimum rolls forward
        continue;
      }
      const pay = Math.min(d.balance, d.minimum);
      d.balance -= pay;
      pool += d.minimum - pay; // minimum left over when the balance clears
    }
    for (const name of order) {
      if (pool <= 0) break;
      const d = open.find((x) => x.name === name);
      if (!d || d.balance <= 0) continue;
      const pay = Math.min(d.balance, pool);
      d.balance -= pay;
      pool -= pay;
    }
  }
  return { months, interest, order, never: months >= 600 };
}

// ---- routing ---------------------------------------------------------------

const ROUTES = [
  { hash: '#/', label: 'Planner', render: renderHome },
  { hash: '#/50-30-20', label: '50/30/20 rule', render: renderRule },
  { hash: '#/emergency-fund', label: 'Emergency fund', render: renderEmergency },
  { hash: '#/debt-payoff', label: 'Debt payoff', render: renderDebt },
  { hash: '#/average-household', label: 'The average household', render: renderAverage },
  { hash: '#/methodology', label: 'Methodology & sources', render: renderMethodology },
];

function currentRoute() {
  const hash = location.hash || '#/';
  return ROUTES.find((r) => hash === r.hash || hash.startsWith(r.hash + '?')) || ROUTES[0];
}

function render() {
  const route = currentRoute();
  document.querySelectorAll('nav a').forEach((a) => {
    a.classList.toggle('active', a.getAttribute('href') === route.hash);
    if (a.getAttribute('href') === route.hash) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.getElementById('view').innerHTML = route.render();
  afterRender(route.hash);
  window.scrollTo(0, 0);
}

function afterRender(hash) {
  if (hash === '#/') bindPlanner();
  if (hash === '#/50-30-20') bindRule();
  if (hash === '#/emergency-fund') bindEmergency();
  if (hash === '#/debt-payoff') bindDebt();
}

window.addEventListener('hashchange', render);

// ---- shared bits -----------------------------------------------------------

function numInput(id, value, label) {
  const shown = String(Math.round(value * 100) / 100);
  return '<input type="number" id="' + id + '" min="0" step="any" inputmode="decimal" value="' +
    shown + '" aria-label="' + esc(label) + '">';
}

function sourceLine(text) {
  return '<p class="source">' + esc(text) + '</p>';
}

// ---- home: the planner -----------------------------------------------------

function renderHome() {
  const t = plannerTotals();
  const rows = plannerRows().map((row) => {
    const del = row.custom
      ? '<button type="button" class="row-del" data-del="' + row.id + '" aria-label="Remove ' + esc(row.name) + '">Remove</button>'
      : '<span class="row-fixed">BLS</span>';
    return '<tr><td>' + esc(row.name) + '</td><td class="kind">' + row.kind + '</td>' +
      '<td>' + numInput('amt-' + row.id, row.amount, row.name + ' per month') + '</td>' +
      '<td class="num">' + pctOf(row.amount, planner.income) + '</td>' +
      '<td>' + del + '</td></tr>';
  }).join('');
  return '' +
    '<h1>The Kitchen Table Ledger</h1>' +
    '<p class="lede">A household budget that adds up. Put your take-home pay at the top, ' +
    'fill in what each part of the month costs, and watch the plan balance — ' +
    'or not — in front of you. The numbers below start as the Rivera household, ' +
    'a named example whose spending is the published US average.</p>' +
    '<section class="planner" aria-label="Monthly budget planner">' +
    '<div class="income-row"><label for="income">Take-home pay, per month</label>' +
    numInput('income', planner.income, 'Take-home pay per month') +
    '<span class="income-note">After tax, what lands in the account.</span></div>' +
    '<p class="summary" id="plan-summary">Total planned ' + money(t.spent) + ' (' +
    pctOf(t.spent, planner.income) + ' of pay) · Left over ' + moneySigned(t.left) + '</p>' +
    '<table class="ledger"><thead><tr><th>Category</th><th>Kind</th>' +
    '<th>Planned / month</th><th>Share of pay</th><th></th></tr></thead>' +
    '<tbody>' + rows + '</tbody>' +
    '<tfoot><tr><th scope="row">Total planned</th><td></td>' +
    '<td class="num" id="total-spent">' + money(t.spent) + '</td>' +
    '<td class="num" id="total-share">' + pctOf(t.spent, planner.income) + '</td><td></td></tr>' +
    '<tr><th scope="row">Left over</th><td></td>' +
    '<td class="num" id="leftover">' + moneySigned(t.left) + '</td>' +
    '<td class="num" id="leftover-share">' + pctOf(t.left, planner.income) + '</td><td></td></tr>' +
    '</tfoot></table>' +
    '<p class="leftover-note" id="leftover-note">' + leftoverNote(t.left) + '</p>' +
    '<div class="add-row"><label for="new-name">Add a category</label>' +
    '<input type="text" id="new-name" maxlength="40" placeholder="e.g. Childcare">' +
    '<select id="new-kind" aria-label="Kind"><option value="needs">needs</option>' +
    '<option value="wants">wants</option></select>' +
    numInput('new-amount', 0, 'Amount per month') +
    '<button type="button" id="add-row">Add</button></div>' +
    '<div class="presets"><span>Start from:</span>' +
    '<button type="button" id="preset-rivera">The Rivera household</button>' +
    '<button type="button" id="preset-us">The US average (BLS 2024)</button>' +
    '<button type="button" id="preset-blank">Blank</button></div>' +
    '<div id="split-bars">' + splitBarsHtml() + '</div>' +
    '<p class="fine">Saved in this browser only. Nothing you type leaves the device. ' +
    '“BLS” marks the rows that start at the national average; change any of them.</p>' +
    '</section>' +
    '<section class="next"><h2>Where to go next</h2><ul>' +
    '<li><a href="#/50-30-20">The 50/30/20 rule</a> — needs, wants and savings, and how the average household compares.</li>' +
    '<li><a href="#/emergency-fund">Emergency fund</a> — what three and six months of essentials cost, and how fast savings gets there.</li>' +
    '<li><a href="#/debt-payoff">Debt payoff</a> — snowball against avalanche on the same debts, in months and in interest.</li>' +
    '<li><a href="#/average-household">The average household</a> — where the average US dollar went in 2024, category by category.</li>' +
    '</ul></section>';
}

function leftoverNote(left) {
  if (left < 0) return 'Over budget by ' + money(-left) + ' a month. Cut a want, or raise the pay figure if it is wrong.';
  if (left === 0) return 'Exactly balanced. Every dollar has a job — and none is left for surprises.';
  return money(left) + ' a month is unassigned. Give it a job: savings, or extra debt payments.';
}

function splitBarsHtml() {
  const t = plannerTotals();
  const income = planner.income || 1;
  const rows = [
    { label: 'Needs', pct: 100 * t.needs / income, value: money(t.needs) + ' · ' + pctOf(t.needs, income) + ' (target 50%)', tone: 'green' },
    { label: 'Wants', pct: 100 * t.wants / income, value: money(t.wants) + ' · ' + pctOf(t.wants, income) + ' (target 30%)', tone: 'amber' },
    { label: 'Left for savings', pct: 100 * Math.max(0, t.left) / income, value: money(Math.max(0, t.left)) + ' · ' + pctOf(Math.max(0, t.left), income) + ' (target 20%)', tone: 'ink' },
  ];
  return barGroup('Needs, wants and what is left', rows,
    'Targets are the 50/30/20 rule (Warren & Tyagi, 2005). The average household spends about 78% on needs — see the 50/30/20 page.');
}

function refreshPlannerTotals() {
  const t = plannerTotals();
  const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
  set('total-spent', money(t.spent));
  set('total-share', pctOf(t.spent, planner.income));
  set('leftover', moneySigned(t.left));
  set('leftover-share', pctOf(t.left, planner.income));
  const note = document.getElementById('leftover-note');
  if (note) note.textContent = leftoverNote(t.left);
  const summary = document.getElementById('plan-summary');
  if (summary) {
    summary.textContent = 'Total planned ' + money(t.spent) + ' (' +
      pctOf(t.spent, planner.income) + ' of pay) · Left over ' + moneySigned(t.left);
  }
  const bars = document.getElementById('split-bars');
  if (bars) bars.innerHTML = splitBarsHtml();
}

function bindPlanner() {
  const incomeEl = document.getElementById('income');
  incomeEl.addEventListener('input', () => {
    planner.income = Math.max(0, Number(incomeEl.value) || 0);
    savePlanner();
    refreshPlannerTotals();
  });
  for (const row of plannerRows()) {
    const el = document.getElementById('amt-' + row.id);
    if (!el) continue;
    el.addEventListener('input', () => {
      const value = Math.max(0, Number(el.value) || 0);
      if (row.custom) {
        const c = planner.custom.find((x) => x.id === row.id);
        if (c) c.amount = value;
      } else {
        planner.amounts[row.id] = value;
      }
      savePlanner();
      refreshPlannerTotals();
    });
  }
  document.querySelectorAll('[data-del]').forEach((btn) => {
    btn.addEventListener('click', () => {
      planner.custom = planner.custom.filter((c) => c.id !== btn.getAttribute('data-del'));
      savePlanner();
      render();
    });
  });
  document.getElementById('add-row').addEventListener('click', () => {
    const nameEl = document.getElementById('new-name');
    const kindEl = document.getElementById('new-kind');
    const amtEl = document.getElementById('new-amount');
    const name = nameEl.value.trim();
    if (!name || planner.custom.length >= 12) return;
    planner.custom.push({
      id: 'custom' + Date.now(), name: name.slice(0, 40),
      kind: kindEl.value === 'wants' ? 'wants' : 'needs',
      amount: Math.max(0, Number(amtEl.value) || 0),
    });
    savePlanner();
    render();
  });
  document.getElementById('preset-rivera').addEventListener('click', () => loadPreset(RIVERA));
  document.getElementById('preset-us').addEventListener('click', () => loadPreset(US_AVERAGE_PRESET));
  document.getElementById('preset-blank').addEventListener('click', () => {
    planner.income = 0;
    for (const row of PLANNER_ROWS) planner.amounts[row.id] = 0;
    planner.custom = [];
    savePlanner();
    render();
  });
}

// ---- 50/30/20 ---------------------------------------------------------------

function renderRule() {
  return '' +
    '<h1>The 50/30/20 rule</h1>' +
    '<p class="lede">One rule, three buckets. From take-home pay: 50% to needs, ' +
    '30% to wants, 20% to savings and extra debt payments. It comes from ' +
    'Elizabeth Warren and Amelia Warren Tyagi’s <em>All Your Worth</em> (2005).</p>' +
    '<section class="calc" aria-label="50/30/20 calculator">' +
    '<div class="income-row"><label for="pay-takehome">Take-home pay, per month</label>' +
    numInput('pay-takehome', 5000, 'Take-home pay per month') + '</div>' +
    '<div id="rule-out"></div></section>' +
    '<section><h2>The average household against the rule</h2>' +
    '<p>The Rivera household takes home ' + money(RIVERA.income) + ' a month and spends the ' +
    'national average. Its split is 78% needs, 18% wants and 4% left for savings — ' +
    'housing alone takes 32%. The rule is a direction to move in, not a pass mark ' +
    'most households clear: when needs run over 50%, the fix is usually a smaller ' +
    'housing or transport bill, not stricter coffee rules.</p>' +
    '<div id="rivera-bars"></div></section>' +
    '<section><h2>What counts as a need?</h2>' +
    '<p>Needs are what keeps the household housed, fed, healthy and able to work: ' +
    'rent or mortgage, utilities, transport to work, groceries, insurance, minimum ' +
    'debt payments. Wants are choices: eating out, streaming, holidays, new clothes ' +
    'beyond replacement. Savings covers the emergency fund first, then extra debt ' +
    'payments, then retirement. Where a category sits is a judgement call — this ' +
    'site states its own rule on the <a href="#/methodology">Methodology page</a>.</p></section>';
}

function ruleHtml(pay) {
  const needs = Math.round(pay * RULE_503020.needs / 100);
  const wants = Math.round(pay * RULE_503020.wants / 100);
  const savings = pay - needs - wants;
  return barGroup('Your split at ' + money(pay) + ' a month', [
    { label: 'Needs · 50%', pct: 50, value: money(needs), tone: 'green' },
    { label: 'Wants · 30%', pct: 30, value: money(wants), tone: 'amber' },
    { label: 'Savings & debt · 20%', pct: 20, value: money(savings), tone: 'ink' },
  ]) + '<p>Worked example: on ' + money(5000) + ' a month, that is ' + money(2500) +
    ' for needs, ' + money(1500) + ' for wants and ' + money(1000) + ' for savings and debt.</p>';
}

function riveraSplit() {
  const t = { needs: 0, wants: 0 };
  for (const row of PLANNER_ROWS) {
    const amount = RIVERA.amounts[row.id] || 0;
    if (row.kind === 'needs') t.needs += amount;
    else t.wants += amount;
  }
  const left = RIVERA.income - t.needs - t.wants;
  return { needs: t.needs, wants: t.wants, left };
}

function bindRule() {
  const out = document.getElementById('rule-out');
  const riv = document.getElementById('rivera-bars');
  const draw = (pay) => {
    out.innerHTML = ruleHtml(pay);
    const s = riveraSplit();
    riv.innerHTML = barGroup('The Rivera household: ' + money(RIVERA.income) + ' take-home', [
      { label: 'Needs', pct: 100 * s.needs / RIVERA.income, value: money(s.needs) + ' · ' + pctOf(s.needs, RIVERA.income), tone: 'green' },
      { label: 'Wants', pct: 100 * s.wants / RIVERA.income, value: money(s.wants) + ' · ' + pctOf(s.wants, RIVERA.income), tone: 'amber' },
      { label: 'Left for savings', pct: 100 * s.left / RIVERA.income, value: money(s.left) + ' · ' + pctOf(s.left, RIVERA.income), tone: 'ink' },
    ]);
  };
  const input = document.getElementById('pay-takehome');
  input.addEventListener('input', () => draw(Math.max(0, Number(input.value) || 0)));
  draw(5000);
}

// ---- emergency fund ----------------------------------------------------------

function renderEmergency() {
  const riveraNeeds = riveraSplit().needs;
  return '' +
    '<h1>Emergency fund</h1>' +
    '<p class="lede">Three to six months of essential spending, in cash, for the month ' +
    'the car, the roof or the job breaks. That is the standard guidance from ' +
    'the Consumer Financial Protection Bureau and from financial planners: ' +
    'a range, not a single magic number.</p>' +
    '<section class="calc" aria-label="Emergency fund calculator">' +
    '<div class="income-row"><label for="ef-essential">Essential spending, per month</label>' +
    numInput('ef-essential', riveraNeeds, 'Essential spending per month') +
    '<span class="income-note">Needs only — housing, food at home, transport, healthcare, insurance. ' +
    'The Rivera household’s needs come to ' + money(riveraNeeds) + '.</span></div>' +
    '<div class="income-row"><label for="ef-save">You can set aside, per month</label>' +
    numInput('ef-save', 300, 'Amount saved per month') + '</div>' +
    '<div id="ef-out"></div></section>' +
    '<section><h2>How to use the number</h2><ul>' +
    '<li>Start with one month. A small cushion beats a perfect plan that never starts.</li>' +
    '<li>Keep it in a savings account, not invested: the point is that it is there on a bad Tuesday.</li>' +
    '<li>Three months fits a two-income household with steady jobs; six fits one income, freelance work, or a single earner.</li>' +
    '<li>When you spend it, rebuilding it becomes the first savings job again.</li>' +
    '</ul></section>';
}

function bindEmergency() {
  const out = document.getElementById('ef-out');
  const draw = () => {
    const essential = Math.max(0, Number(document.getElementById('ef-essential').value) || 0);
    const save = Math.max(0, Number(document.getElementById('ef-save').value) || 0);
    const three = essential * 3;
    const six = essential * 6;
    const months = (target) => (save > 0 ? Math.ceil(target / save) : null);
    const m3 = months(three);
    const m6 = months(six);
    const line = (target, m) => '<tr><th scope="row">' + esc(target) + '</th><td class="num">' +
      money(essential * (target === 'Three months' ? 3 : 6)) + '</td><td class="num">' +
      (m === null ? '—' : m + (m === 1 ? ' month' : ' months')) + '</td></tr>';
    out.innerHTML = '<table class="ledger"><thead><tr><th>Target</th><th>Amount</th>' +
      '<th>Months at ' + money(save) + ' / month</th></tr></thead><tbody>' +
      line('Three months', m3) + line('Six months', m6) + '</tbody></table>' +
      (save > 0
        ? '<p>At ' + money(save) + ' a month, the three-month cushion takes ' + m3 +
          (m3 === 1 ? ' month' : ' months') + ' and the six-month cushion ' + m6 +
          (m6 === 1 ? ' month' : ' months') + '.</p>'
        : '<p>Enter a monthly savings amount to see how long each target takes.</p>');
  };
  document.getElementById('ef-essential').addEventListener('input', draw);
  document.getElementById('ef-save').addEventListener('input', draw);
  draw();
}

// ---- debt payoff --------------------------------------------------------------

let debts = EXAMPLE_DEBTS.map((d) => ({ ...d }));

function renderDebt() {
  const rows = debts.map((d, i) =>
    '<tr><td><input type="text" value="' + esc(d.name) + '" data-debt="' + i +
    '" data-field="name" aria-label="Debt name" maxlength="30"></td>' +
    '<td>' + numInput('bal-' + i, d.balance, d.name + ' balance') + '</td>' +
    '<td>' + numInput('apr-' + i, d.apr, d.name + ' APR') + '</td>' +
    '<td>' + numInput('min-' + i, d.minimum, d.name + ' minimum payment') + '</td>' +
    '<td><button type="button" class="row-del" data-del-debt="' + i + '">Remove</button></td></tr>'
  ).join('');
  return '' +
    '<h1>Debt payoff: snowball vs avalanche</h1>' +
    '<p class="lede">Two ways to attack the same debts. The snowball pays the smallest ' +
    'balance first, for quick wins. The avalanche pays the highest interest rate ' +
    'first, which costs the least. Same debts, same extra payment — different ' +
    'order, different bill.</p>' +
    '<section class="calc" aria-label="Debt payoff calculator">' +
    '<table class="ledger"><thead><tr><th>Debt</th><th>Balance</th><th>APR %</th>' +
    '<th>Minimum / month</th><th></th></tr></thead><tbody>' + rows + '</tbody></table>' +
    '<div class="income-row"><label for="extra-payment">Extra payment, per month</label>' +
    numInput('extra-payment', EXAMPLE_EXTRA_PAYMENT, 'Extra payment per month') +
    '<span class="income-note">On top of every minimum, aimed at one debt at a time.</span></div>' +
    '<div class="debt-actions"><button type="button" id="add-debt">Add a debt</button>' +
    '<button type="button" id="reset-debt">Reset example</button></div>' +
    '<div id="debt-out"></div></section>' +
    '<section><h2>About the example</h2><p>The three debts above are an invented ' +
    'example, labelled as such. Their rates sit near the real average: in 2024, ' +
    'credit cards charged an average of ' + FED_AVG_APR_ASSESSED + '% APR on accounts ' +
    'assessed interest (' + FED_AVG_APR_ALL + '% across all accounts) — Federal Reserve ' +
    'G.19, Consumer Credit, ' + FED_YEAR + '. Edit any figure and the comparison ' +
    'recomputes. Interest is charged monthly at APR ÷ 12; minimums are paid on ' +
    'every debt, and the extra payment plus freed minimums go to the target debt.</p></section>';
}

function debtResultsHtml(extra) {
  const snow = simulatePayoff(debts, extra, 'snowball');
  const aval = simulatePayoff(debts, extra, 'avalanche');
  if (debts.length === 0 || debts.every((d) => d.balance <= 0)) {
    return '<p>No debts entered. Add one above to compare the two methods.</p>';
  }
  const card = (title, result) => {
    const body = result.never
      ? '<p class="warn">More than 50 years: the minimums do not cover the interest. Raise the extra payment.</p>'
      : '<p class="big">' + result.months + (result.months === 1 ? ' month' : ' months') +
        ' · ' + money(result.interest) + ' interest</p>';
    return '<div class="result-card"><h3>' + esc(title) + '</h3>' + body +
      '<p class="order">Order: ' + esc(result.order.join(' → ')) + '</p></div>';
  };
  const saved = snow.interest - aval.interest;
  const verdict = aval.interest <= snow.interest
    ? 'Avalanche wins here: ' + money(Math.max(0, saved)) + ' less interest than the snowball' +
      (snow.months === aval.months ? ', in the same ' + aval.months + ' months.' : ' and ' + (snow.months - aval.months) + ' fewer months.')
    : 'Snowball wins here on interest — unusual; check the rates, since the avalanche normally costs less.';
  return '<div class="results">' + card('Snowball — smallest balance first', snow) +
    card('Avalanche — highest APR first', aval) + '</div>' +
    '<p class="verdict">' + esc(verdict) + '</p>';
}

function bindDebt() {
  const out = document.getElementById('debt-out');
  const draw = () => {
    const extra = Math.max(0, Number(document.getElementById('extra-payment').value) || 0);
    out.innerHTML = debtResultsHtml(extra);
  };
  const readInputs = () => {
    debts.forEach((d, i) => {
      const nameEl = document.querySelector('[data-debt="' + i + '"][data-field="name"]');
      if (nameEl) d.name = nameEl.value.trim().slice(0, 30) || d.name;
      const bal = document.getElementById('bal-' + i);
      const apr = document.getElementById('apr-' + i);
      const min = document.getElementById('min-' + i);
      if (bal) d.balance = Math.max(0, Number(bal.value) || 0);
      if (apr) d.apr = Math.max(0, Number(apr.value) || 0);
      if (min) d.minimum = Math.max(0, Number(min.value) || 0);
    });
  };
  debts.forEach((d, i) => {
    ['bal-' + i, 'apr-' + i, 'min-' + i].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', () => { readInputs(); draw(); });
    });
    const nameEl = document.querySelector('[data-debt="' + i + '"][data-field="name"]');
    if (nameEl) nameEl.addEventListener('input', () => { readInputs(); draw(); });
  });
  document.querySelectorAll('[data-del-debt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      debts.splice(Number(btn.getAttribute('data-del-debt')), 1);
      render();
    });
  });
  document.getElementById('extra-payment').addEventListener('input', draw);
  document.getElementById('add-debt').addEventListener('click', () => {
    if (debts.length >= 8) return;
    debts.push({ name: 'New debt', balance: 1000, apr: 24, minimum: 30 });
    render();
  });
  document.getElementById('reset-debt').addEventListener('click', () => {
    debts = EXAMPLE_DEBTS.map((d) => ({ ...d }));
    render();
  });
  draw();
}

// ---- the average household ----------------------------------------------------

function renderAverage() {
  const yourPlan = {
    housing: planner.amounts.housing,
    transport: planner.amounts.transport,
    food: planner.amounts.foodHome + planner.amounts.foodAway,
    insurance: planner.amounts.insurance,
    health: planner.amounts.health,
    entertainment: planner.amounts.entertainment,
    cash: planner.amounts.cash,
    apparel: planner.amounts.clothing,
    education: planner.amounts.education,
    other: planner.amounts.other,
  };
  const rows = BLS_CATEGORIES.map((c) => {
    const monthly = Math.round(c.annual / 12);
    const yours = yourPlan[c.id];
    return '<tr><td>' + esc(c.name) + '</td><td class="num">' + money(c.annual) +
      '</td><td class="num">' + money(monthly) + '</td><td class="num">' +
      c.share.toFixed(1) + '%</td><td class="num">' +
      (yours === null || yours === undefined ? '—' : money(yours)) + '</td>' +
      '<td class="note">' + esc(c.note) + '</td></tr>';
  }).join('');
  return '' +
    '<h1>Where the average dollar goes</h1>' +
    '<p class="lede">The average American household spent ' + money(BLS_TOTAL_ANNUAL) +
    ' in ' + BLS_YEAR + ' — ' + money(Math.round(BLS_TOTAL_ANNUAL / 12)) +
    ' a month (Bureau of Labor Statistics, Consumer Expenditure Survey ' + BLS_YEAR +
    '). Mean income before taxes was ' + money(BLS_MEAN_INCOME_BEFORE_TAX) +
    '; the median household income was ' + money(CENSUS_MEDIAN_INCOME_ANNUAL) +
    ' (U.S. Census Bureau, ' + CENSUS_YEAR + '). The “Your plan” column reads ' +
    'your planner from the home page, so you can see where you sit against the average.</p>' +
    '<table class="ledger wide"><thead><tr><th>Category</th><th>Per year</th>' +
    '<th>Per month</th><th>Share</th><th>Your plan / mo</th><th>What it covers</th></tr></thead>' +
    '<tbody>' + rows + '</tbody>' +
    '<tfoot><tr><th scope="row">Total spending</th><td class="num">' + money(BLS_TOTAL_ANNUAL) +
    '</td><td class="num">' + money(Math.round(BLS_TOTAL_ANNUAL / 12)) +
    '</td><td class="num">100.0%</td><td class="num">' + money(plannerTotals().spent) +
    '</td><td></td></tr></tfoot></table>' +
    barGroup('Share of the average household’s spending', BLS_CATEGORIES.map((c) => ({
      label: c.name, pct: c.share, value: c.share.toFixed(1) + '%',
      tone: c.id === 'housing' ? 'green' : undefined,
    })), 'Source: BLS Consumer Expenditure Survey 2024. “Everything else” is the residual: the total minus the nine listed categories.') +
    '<p>Housing takes a third of the average budget — the single fact that shapes ' +
    'every other choice. Food away from home ($3,945 a year) is inside the food row; ' +
    'the planner splits it out so you can see what cooking saves.</p>';
}

// ---- methodology --------------------------------------------------------------

function renderMethodology() {
  return '' +
    '<h1>Methodology &amp; sources</h1>' +
    '<section><h2>How numbers are written here</h2><ul>' +
    '<li>Every benchmark figure carries its source and year next to it.</li>' +
    '<li>Monthly figures are annual figures divided by 12, rounded to the dollar.</li>' +
    '<li>Shares are the category divided by total spending, to one decimal.</li>' +
    '<li>Figures the site computes from your own entries are labelled as yours, not as facts.</li>' +
    '</ul></section>' +
    '<section><h2>Sources</h2><ul class="sources">' +
    '<li>Bureau of Labor Statistics, Consumer Expenditure Survey 2024 (released 19 Dec 2025): average annual spending $78,535; category breakdown; mean income before taxes $104,207.</li>' +
    '<li>U.S. Census Bureau, American Community Survey 2024, 1-year estimates (ACSBR-025): median household income $81,604.</li>' +
    '<li>Federal Reserve G.19, Consumer Credit, 2024: average credit-card APR 22.89% on accounts assessed interest, 21.58% on all accounts.</li>' +
    '<li>Elizabeth Warren &amp; Amelia Warren Tyagi, <em>All Your Worth</em> (2005): the 50/30/20 rule.</li>' +
    '<li>Consumer Financial Protection Bureau guidance: an emergency fund of three to six months of essential spending.</li>' +
    '</ul></section>' +
    '<section><h2>The needs/wants rule this site uses</h2>' +
    '<p>Needs are what keeps the household housed, fed, healthy and able to work. ' +
    'Wants are choices that can be cut without harm. Savings is whatever is left. ' +
    'Two judgement calls are stated plainly: clothing counts as a need, education ' +
    'as a want (it is an investment, but it is a chosen one), and insurance and ' +
    'pensions count as a need because the payments are not optional month to month.</p></section>' +
    '<section><h2>What is not here</h2><ul>' +
    '<li>No state or city breakdown: the BLS figures above are national averages.</li>' +
    '<li>No 2025 spending data: the Consumer Expenditure Survey for 2025 is not published yet.</li>' +
    '<li>The Rivera household’s name is invented; its numbers are the published averages.</li>' +
    '<li>The three debts on the payoff page are an invented example, labelled as such.</li>' +
    '<li>Nothing here is financial advice. The calculators show arithmetic; your circumstances decide what to do with it.</li>' +
    '</ul></section>';
}

// ---- boot ---------------------------------------------------------------------

render();
