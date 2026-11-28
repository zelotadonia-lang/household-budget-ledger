// Data for The Kitchen Table Ledger. Every benchmark figure below is a
// published number with its source and year next to it; nothing here is
// invented. Amounts are US dollars. Monthly figures are the annual figure
// divided by 12, rounded to the nearest dollar.

'use strict';

// Bureau of Labor Statistics, Consumer Expenditure Survey 2024
// (released 19 December 2025). Average annual spending of a US consumer
// unit: $78,535. Mean income before taxes 2024: $104,207.
const BLS_YEAR = 2024;
const BLS_TOTAL_ANNUAL = 78535;
const BLS_MEAN_INCOME_BEFORE_TAX = 104207;

// The nine largest spending categories, as BLS publishes them, plus one
// residual row for the rest (personal care, alcohol, tobacco, reading,
// miscellaneous), computed as the total minus the nine listed rows.
const BLS_CATEGORIES = [
  { id: 'housing', name: 'Housing', annual: 26266, share: 33.4, note: 'Rent or mortgage, utilities, household upkeep' },
  { id: 'transport', name: 'Transportation', annual: 13318, share: 17.0, note: 'Cars, fuel, insurance, public transit' },
  { id: 'food', name: 'Food', annual: 10169, share: 12.9, note: '$6,224 at home, $3,945 away from home' },
  { id: 'insurance', name: 'Personal insurance & pensions', annual: 9817, share: 12.5, note: 'Life insurance, Social Security, retirement' },
  { id: 'health', name: 'Healthcare', annual: 6204, share: 7.9, note: 'Insurance, medical services, drugs, supplies' },
  { id: 'entertainment', name: 'Entertainment', annual: 3613, share: 4.6, note: 'Streaming, sports, hobbies, pets' },
  { id: 'cash', name: 'Cash contributions', annual: 2278, share: 2.9, note: 'Gifts, donations, support to others' },
  { id: 'apparel', name: 'Apparel & services', annual: 1963, share: 2.5, note: 'Clothing, footwear, laundry, tailoring' },
  { id: 'education', name: 'Education', annual: 1571, share: 2.0, note: 'Tuition, books, tutoring' },
  { id: 'other', name: 'Everything else', annual: 3336, share: 4.3, note: 'Personal care, alcohol, tobacco, reading, miscellaneous (residual)' },
];

// Median household income 2024: $81,604 (U.S. Census Bureau, American
// Community Survey 1-year estimates, ACSBR-025; up 2.0% in real terms
// from $80,002 in 2023).
const CENSUS_MEDIAN_INCOME_ANNUAL = 81604;
const CENSUS_YEAR = 2024;

// Average credit-card APR 2024: 22.89% on accounts assessed interest,
// 21.58% on all accounts (Federal Reserve G.19, Consumer Credit).
const FED_AVG_APR_ASSESSED = 22.89;
const FED_AVG_APR_ALL = 21.58;
const FED_YEAR = 2024;

// The 50/30/20 rule: Elizabeth Warren & Amelia Warren Tyagi,
// "All Your Worth" (2005). 50% needs, 30% wants, 20% savings and extra
// debt payments, all from take-home pay.
const RULE_503020 = { needs: 50, wants: 30, savings: 20, source: 'Warren & Tyagi, All Your Worth (2005)' };

// The planner's eleven rows. "kind" is this site's own classification rule:
// needs are what keeps the household housed, fed, healthy and able to
// work; wants are choices that can be cut without harm; savings is
// whatever is left. The rule is stated on the Methodology page.
// Food away from home is 328, not 329, so the eleven rows sum exactly to
// the $6,545 monthly average (3,945 / 12 = 328.75); every other row is
// the annual figure divided by 12, rounded.
const PLANNER_ROWS = [
  { id: 'housing', name: 'Housing', kind: 'needs', blsMonthly: 2189 },
  { id: 'transport', name: 'Transportation', kind: 'needs', blsMonthly: 1110 },
  { id: 'foodHome', name: 'Food at home', kind: 'needs', blsMonthly: 519 },
  { id: 'foodAway', name: 'Food away from home', kind: 'wants', blsMonthly: 328 },
  { id: 'health', name: 'Healthcare', kind: 'needs', blsMonthly: 517 },
  { id: 'insurance', name: 'Insurance & pensions', kind: 'needs', blsMonthly: 818 },
  { id: 'entertainment', name: 'Entertainment', kind: 'wants', blsMonthly: 301 },
  { id: 'clothing', name: 'Clothing', kind: 'needs', blsMonthly: 164 },
  { id: 'education', name: 'Education', kind: 'wants', blsMonthly: 131 },
  { id: 'cash', name: 'Cash contributions', kind: 'wants', blsMonthly: 190 },
  { id: 'other', name: 'Everything else', kind: 'wants', blsMonthly: 278 },
];

// The Rivera household: a named example household whose numbers add up.
// Take-home pay $6,800 a month; spending is the BLS 2024 national
// average, $6,545 a month, leaving $255. Their name is invented; their
// numbers are the published averages.
const RIVERA = {
  name: 'The Rivera household',
  income: 6800,
  amounts: { housing: 2189, transport: 1110, foodHome: 519, foodAway: 328, health: 517, insurance: 818, entertainment: 301, clothing: 164, education: 131, cash: 190, other: 278 },
};

// The US average as a planner preset: same BLS spending, income set to
// the average itself, so the plan balances exactly at $0 left.
const US_AVERAGE_PRESET = {
  name: 'The US average (BLS 2024)',
  income: 6545,
  amounts: { housing: 2189, transport: 1110, foodHome: 519, foodAway: 328, health: 517, insurance: 818, entertainment: 301, clothing: 164, education: 131, cash: 190, other: 278 },
};

// Example debts for the payoff calculator. Balances and APRs are an
// invented example, labelled as such on the page; the average APR quoted
// beside them is the Fed's published 22.89%.
const EXAMPLE_DEBTS = [
  { name: 'Store card', balance: 1200, apr: 29.99, minimum: 36 },
  { name: 'Credit card A', balance: 4500, apr: 26.99, minimum: 135 },
  { name: 'Credit card B', balance: 2800, apr: 19.99, minimum: 84 },
];
const EXAMPLE_EXTRA_PAYMENT = 200;
