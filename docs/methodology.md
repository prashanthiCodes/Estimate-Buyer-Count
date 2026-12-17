# Method and data

## Calculation, repeated in full for every gap amount
1. Adjusted purchase price = property price − gap amount, never below $0.
2. Down payment = adjusted price × down payment %. Mortgage = adjusted price − down payment.
3. Principal and interest = mortgage × r(1 + r)^n ÷ ((1 + r)^n − 1), where r is the yearly rate ÷ 12 and n is the number of months.
4. Monthly cost = principal and interest + adjusted price × tax rate ÷ 12 + insurance ÷ 12 + PMI.
5. PMI = mortgage × PMI rate ÷ 12, only when the down payment is below 20%.
6. Counted rent (multi-unit, optional) = units rented × rent × (1 − vacancy) × (1 − uncollected) × share counted.
7. Required annual income = (monthly cost ÷ maximum housing cost % − counted rent) × 12.

## Counting households
Each ACS income group is eligible (its lowest income meets the requirement), not yet eligible (its highest does not) or uncertain (the requirement falls inside it). Groups are never split.
- The displayed eligible count is conservative: it includes only groups that meet the requirement in full. Uncertain groups are shown in the charts but never counted as eligible.
- Eligibility rate = eligible count ÷ all households in the group, including uncertain ones.
- The $100,000-and-above group has no upper limit, so it is uncertain when the required income is above $100,000.
- Additional eligible = eligible count at the gap amount − eligible count at $0.
- Renters and owners are separate households. A missing count stays missing and is never read as zero.

## Defaults
Rate 6.5%, 30 years, 5% down, tax 1.5%, insurance $1,700, PMI 0.75%, maximum housing cost 30% (28% alternative). Rent $1,530 per unit (HUD FY2027 small area fair market rent, two bedrooms, ZIP 60623), 75% of rent counted, vacancy and uncollected rent 0%.

Not modeled: utilities, maintenance, HOA fees, other debts, credit, savings.

## Data
Everything comes from `North_Lawndale_2024_14_Tracts_ACS_and_Sales.xlsx`. `tools/build-data.mjs` validates the workbook and writes `data/data.js`, which the page runs on. `js/workbook-loader.js` is used only by that tool. The page repeats a short integrity check when it opens and reports problems in the browser console.

- **Households:** 2024 ACS, 12,307 households in 14 tracts, by tenure and five income groups.
- **Prices:** the workbook's supplied tract medians, from its complete 2020–2024 sales records with no year filter: 134 single-family, 544 two-unit, 243 three- and four-unit combined. The dashboard labels this figure "2024 Median Price" by choice of the project team. It is not the median of 2024 sales alone, which is $225,000 for single-family and $315,000 for 2-unit. Three- and four-unit homes are one property type with one price. With rental income on, it starts with two rented units, as in a 3-unit building; choose three for a 4-unit building. The community price is the median of all pooled sales.
- Tract 8386 has no single-family sales. Tracts 2916, 8430, 8431 and 8433 have one or two. Fewer than 10 sales is flagged beside the price.
- Four deeds cover several properties at one package price (11 rows). They are kept, as in the supplied medians.
