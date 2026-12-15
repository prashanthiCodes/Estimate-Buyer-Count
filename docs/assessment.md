# Assessment and plan

Written for the version inside the [sff-housing-dashboard](https://github.com/osolis5/sff-housing-dashboard) site. This repository holds the same dashboard on its own, so `affordability/` below means the top folder here.

The seven items requested before implementation (project brief, section 18).

## 1. Existing architecture
- Static site, no build step. Root `index.html` holds the tabs, the D3 charts and their data inline. It must also work when opened by double-click, so data cannot be fetched at run time.
- Subpages (`foreclosure-timeline/`, `foreclosure-unit-grid/`) are self-contained folders embedded as iframes that report their height. `affordability/` follows that pattern.
- `piti-calculator/` is one script rendered both standalone and inside the Gap Analysis tab. It compares four benchmark incomes with one home price. It does not count households against a price.

## 2. Reused
| Item | How |
|---|---|
| Payment, PMI and required-income formulas | Same formulas, extracted without page code. A test confirms the same result: $325,000 at 28% gives $2,692 a month and $115,388 a year |
| Rent rule (75% counted as income) | Same, with vacancy and collection allowances added |
| Colors, fonts, cards, D3 v7 | Same |
| Gap Analysis tab | Kept as it was, and still the landing tab |

Not reusable: the benchmark-income panels and the price tiers, which answer a different question.

## 3. Workbook inventory
| Worksheet | Contents found |
|---|---|
| `ACS_2024_14_Tracts` | 14 tracts, 222 columns. Owner, renter and total household columns reconcile with the income groups in every tract |
| `SFH_Sales` | 134 sales, 2020 to 2024 |
| `TwoFour_Sales` | 787 sales: 544 two-unit, 224 three-unit, 19 four-unit |
| `Tract_List` | 14 GEOIDs |
| `Read_Me` | Notes. It still mentions `2024_Median_House_Prices` and `Sales_Summary`, which are not in the file |
| `2020_2024_Tract_Median_Prices` | Counts and medians for three categories. All match a recalculation from the records |

Observations, none of which change the supplied figures:
- Tract 8386 has no single-family sales. Tracts 2916, 8430, 8431 and 8433 have one or two.
- Four deeds cover several properties (11 rows), and each row carries the price of the whole package. Removing the two-to-four-unit rows moves one tract median noticeably: two-unit in Tract 8415, from $300,250 to $287,500.
- `PIN` in `SFH_Sales` was rounded by Excel (134 sales, 32 distinct values). The full parcel number survives in `Sales_Primary_Key`. Nothing here joins on PIN.

## 4. Data processing
`js/workbook-loader.js` reads the .xlsx, runs the section 14 checks and returns the dataset. The browser and `tools/build-data.mjs` share that one file. The supplied medians are used as given. They are recalculated only to compare, and differences are reported, never overwritten. No year filter exists anywhere.

    node tools/build-data.mjs North_Lawndale_2024_14_Tracts_ACS_and_Sales.xlsx

This writes `data/data.js`, all 222 ACS columns as JSON, and the price summary. Add `--with-sales` to export sale-by-sale records as well. They are left out of the repository because it is public and the page does not need them. Without Node, load the file on the page and use **Download data.js**.

## 5. Calculation method
See `methodology.md`.

## 6. Layout
Controls on the left. On the right, in order: the answer in one sentence with five key figures, eligibility, incomes, gap scenarios, monthly cost, property types, tracts, method and data check.

## 7. Open questions
1. **Community price.** The median sheet is by tract. For All North Lawndale the dashboard uses the median of all pooled sales, not an average of tract medians. Is that the figure SFF wants?
2. **Threshold.** The brief lists 28% as the calculator default and 30% as primary. The dashboard starts at 30%. The older calculator still starts at 28%.
3. **Development costs.** Real budgets by property type are needed. The placeholder is price plus $100,000, from the brief's example.
4. **Vacancy.** The 75% rent share already allows for vacancy. Extra vacancy starts at 0% to avoid counting it twice.
5. **Finer incomes.** The calculator already holds eleven renter income groups. Matching owner and tract data would narrow the uncertain counts.
6. **Low-sample cutoffs** (under 5 and under 10 sales) are display choices. Please confirm.
