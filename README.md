# Estimate-Buyer-Count

**Live dashboard: https://prashanthicodes.github.io/Estimate-Buyer-Count/**

How many North Lawndale renter and existing owner households could potentially afford a home, and how many more at each gap amount. The gap amount lowers the buyer's purchase price. Works for the whole community or one census tract, for single-family and two- to four-unit homes.

Results are modeled estimates. They are not confirmed buyers or mortgage approvals.

- `index.html` is the page. It is plain HTML, CSS and JavaScript with no build step.
- `js/` holds the calculations and charts, `data/` the figures the page uses.
- `docs/methodology.md` explains the formulas, assumptions and sources.

Update the data: `node tools/build-data.mjs <workbook.xlsx>`. Run the tests: `node tests/run-tests.mjs` (needs Python with openpyxl).
