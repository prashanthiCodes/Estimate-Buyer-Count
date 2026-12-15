# Method, assumptions and data

## Formulas
- Principal and interest = loan × r(1 + r)^n ÷ ((1 + r)^n − 1), where r is the yearly rate ÷ 12 and n is the number of months.
- Monthly cost = principal and interest + price × tax rate ÷ 12 + insurance ÷ 12 + PMI.
- PMI = loan × PMI rate ÷ 12 while the loan is above 80% of the price.
- Counted rent = rented units × rent × (1 − vacancy) × (1 − uncollected) × share counted.
- Income needed = (monthly cost ÷ housing share − counted rent) × 12.

## Counting households
Each ACS income group is eligible (its lowest income meets the requirement), ineligible (its highest does not) or uncertain. Groups are never split.
- Conservative count = eligible groups. Upper bound = eligible + uncertain.
- Above $100,000 the open-ended top group is uncertain, not ruled out.
- Owners and renters are separate households and can be added. Property types overlap and cannot.
- A missing count makes the result unavailable. It is never read as zero.

## Gap structures
| Structure | Sale price | Loan | Property tax |
|---|---|---|---|
| Buyer: lower the price | price − amount | falls with the price | falls |
| Buyer: down payment help | unchanged | loan − amount | unchanged |
| Developer: fill the cost gap | min(price, (cost − amount) ÷ (1 − selling cost)) | follows the sale price | follows the sale price |

On the developer side the amount first covers development cost above the sale price. With the brief's example (cost $300,000, contribution $100,000, sale $200,000) the whole contribution closes that difference and the buyer's price does not change. Sale proceeds repay other financing first, then the developer and SFF in the order selected. Whatever SFF does not get back is shown as not recovered.

## Editable assumptions
Rate 6.5%, 30 years, 5% down, tax 1.5%, insurance $1,700, PMI 0.75%, housing share 30%, rent share 75%, rent $1,530 per unit (HUD FY2027 small area fair market rent, two bedrooms, ZIP 60623, from `piti-calculator/data.json`), vacancy and uncollected rent 0%, development cost = price + $100,000, developer equity = 10% of cost, selling costs 0%, 12 months to sale.

Not modeled: HOA fees, utilities, maintenance, other debts, credit, savings, owners' existing equity.

## Data
| File | Contents | Source |
|---|---|---|
| `data/data.js` | What the page runs on | Built from the workbook |
| `data/acs_2024_tracts.json` | All 222 ACS columns, 14 tracts | `ACS_2024_14_Tracts` |
| `data/property_prices_2020_2024.json` | Medians and counts by tract and category, plus pooled medians | `2020_2024_Tract_Median_Prices`; pooled medians from the sales records |
| `data/north_lawndale_tracts.geojson` | 14 tract boundaries, unmodified | U.S. Census Bureau 2020 cartographic boundary file |

Dataset fields: `tracts[].geoid` (full 11 digits, used for every join), `number` (short label), `owner[5]` and `renter[5]` (`Own_HH_Inc_*_E`, `Rent_HH_Inc_*_E`, lowest to highest), `prices.sf|u2|u34` (`median`, `count`), `pooledPrices`, `validation[]`.

**Source period.** The workbook's property-price estimates use its complete 2020–2024 transaction records. The dashboard labels them 2024 estimates as a reporting convention and states that they are not from 2024 sales alone.

## Tests
`node tests/run-tests.mjs` from this folder. Loader tests use a synthetic workbook generated at run time. It is not North Lawndale data and is never saved in the repository.
