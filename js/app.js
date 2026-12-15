/* State, controls and rendering. All results come from the calculation modules; nothing is hardcoded here. */
(function () {
  'use strict';
  const { $, esc, n0, usd, usdK, pct, range } = SFF.viz, V = SFF.viz, T = SFF.tracts, A = SFF.afford, G = SFF.gap;
  const AMOUNTS = [0, 25000, 50000, 75000, 100000];
  const DEF = () => ({ geo: 'all', type: 'sf', pop: 'renter', price: null, amount: 0, custom: false, customAmount: 125000, structure: 'price', devCost: null, equity: null, sellPct: 0, priority: 'equity', months: 12,
    ratePct: 6.5, years: 30, downPct: 5, taxPct: 1.5, insurance: 1700, pmiPct: .75, thresholdPct: 30,
    rentOn: false, rentedUnits: null, rentPerUnit: 1530, vacancyPct: 0, collectionPct: 0, treatmentPct: 75, target: null });
  let S = DEF(), D = SFF.DATA, sort = { k: 'upper', d: -1 }, minSales = 0, metric = 'upper', loadError = '';
  const POPS = { renter: 'Renters', owner: 'Owners', both: 'Both' };
  const STRUCT = { price: ['Buyer side: lower the price', 'The buyer pays less for the home.'], down: ['Buyer side: down payment help', 'Same price, smaller loan.'], dev: ['Developer side: fill the cost gap', 'Covers building cost above the sale price.'] };

  const ty = k => T.TYPES.find(t => t.key === (k || S.type));
  const here = () => T.place(D, S.geo);
  function refPrice(type, place) {
    const p = place.prices && place.prices[type.price];
    if (p) return { value: p.median, count: p.count };
    return D.interimPrices ? { value: D.interimPrices[type.price], count: null, interim: true } : { value: null, count: null };
  }
  function priceOf(type, place) {
    const r = refPrice(type, place);
    return type.key === S.type && S.price != null && place.name === here().name ? Object.assign({}, r, { value: S.price, edited: true }) : r;
  }
  /* a development cost you type is used everywhere; otherwise it is the local price plus $100,000 (the brief's example gap) */
  function gapFor(price, amount) {
    const devCost = S.devCost == null ? price + 100000 : S.devCost;
    return { structure: S.structure, amount, devCost, equity: S.equity == null ? Math.round(devCost * .1) : S.equity, sellPct: S.sellPct, priority: S.priority, months: S.months };
  }
  function run(type, place, amount, over) {
    const p = priceOf(type, place); if (p.value == null) return null;
    const s = G.scenario(p.value, type.units, over ? Object.assign({}, S, over) : S, gapFor(p.value, amount));
    s.renter = A.count(place.renter, s.required); s.owner = A.count(place.owner, s.required);
    s.both = s.renter && s.owner ? A.combine(s.renter, s.owner) : null; s.pick = s[S.pop];
    return s;
  }
  const popWord = () => ({ renter: 'renter households', owner: 'existing owner households', both: 'households' })[S.pop];
  const homeWord = p => `${usd(p)} ${ty().noun}`;
  const bodyRows = a => a.map(r => `<tr${r.cls ? ` class="${r.cls}"` : ''}${r.id ? ` data-id="${r.id}"` : ''}>${r.c.map(c => `<td>${c}</td>`).join('')}</tr>`).join('');
  const table = (h, rows) => `<thead><tr>${h.map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${bodyRows(rows)}</tbody>`;
  const clear = (counts, income) => { const r = A.count(counts, income); return r ? n0(r.conservative) : 'n/a'; };
  const plus = v => v > 0 ? `<span class="g">+${n0(v)}</span>` : v < 0 ? '−' + n0(-v) : '0';

  /* ---------- controls ---------- */
  const seg = (id, items, val, fn) => { $(id).innerHTML = items.map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${String(k) === String(val)}">${l}</button>`).join('');
    $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.v; fn(k); render(); const again = [...$(id).children].find(x => x.dataset.v === k); if (again) again.focus(); }; };
  const money = s => { const v = parseInt(String(s).replace(/[^0-9]/g, ''), 10); return isFinite(v) ? Math.min(v, 5e6) : null; };
  const setMoney = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v == null ? '' : n0(v); };
  const RANGES = { thresholdPct: '%', ratePct: '%', downPct: '%', taxPct: '%', pmiPct: '%', vacancyPct: '%', collectionPct: '%', treatmentPct: '%', sellPct: '%', months: '' };
  Object.keys(RANGES).forEach(k => $(k).addEventListener('input', () => { S[k] = +$(k).value; render(); }));
  const onMoney = (id, fn) => { $(id).addEventListener('input', () => { fn(money($(id).value)); render(); }); $(id).addEventListener('change', () => { $(id).blur(); render(); }); };
  onMoney('price', v => { if (v == null) S.price = null; else if (v >= 10000) S.price = v; });
  onMoney('custom', v => { S.customAmount = v || 0; S.amount = S.customAmount; });
  onMoney('devCost', v => { S.devCost = v; }); onMoney('equity', v => { S.equity = v; });
  onMoney('rentPerUnit', v => { S.rentPerUnit = v || 0; }); onMoney('insurance', v => { S.insurance = v || 0; }); onMoney('target', v => { S.target = v; });
  $('rentOn').addEventListener('change', () => { S.rentOn = $('rentOn').checked; render(); });
  $('rentedUnits').addEventListener('change', () => { S.rentedUnits = +$('rentedUnits').value; render(); });
  const setGeo = v => { S.geo = v; S.price = null; S.target = null; render(); };
  $('geo').addEventListener('change', () => setGeo($('geo').value));
  $('reset').addEventListener('click', () => { S = DEF(); render(); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return;
    if (b.dataset.do === 'price-reset') S.price = null; if (b.dataset.do === 'dev-reset') { S.devCost = null; S.equity = null; } if (b.dataset.do === 'rent-toggle') S.rentOn = !S.rentOn; render(); });

  function controls(price) {
    $('geo').innerHTML = `<option value="all">All North Lawndale</option>` + T.TRACTS.map(t => `<option value="${t.geoid}"${D.tracts ? '' : ' disabled'}>${t.name}${D.tracts ? '' : ' (needs workbook)'}</option>`).join('');
    $('geo').value = S.geo;
    seg('type', T.TYPES.map(t => [t.key, t.label]), S.type, k => { S.type = k; S.price = null; S.rentedUnits = null; S.target = null; });
    seg('pop', Object.entries(POPS), S.pop, k => { S.pop = k; });
    seg('amt', AMOUNTS.map(a => [a, usdK(a)]).concat([['c', 'Custom']]), S.custom ? 'c' : S.amount, k => { S.custom = k === 'c'; S.amount = S.custom ? S.customAmount : +k; });
    $('custom-f').hidden = !S.custom; setMoney('custom', S.customAmount);
    seg('structure', Object.entries(STRUCT).map(([k, [a, b]]) => [k, `<b>${a}</b><span>${b}</span>`]), S.structure, k => { S.structure = k; });
    seg('priority', [['equity', 'Developer first'], ['sff', 'SFF first']], S.priority, k => { S.priority = k; });
    seg('years', [[15, '15 yr'], [20, '20 yr'], [30, '30 yr']], S.years, k => { S.years = +k; });
    seg('thr', [[30, '30% primary'], [28, '28% alternative']], S.thresholdPct, k => { S.thresholdPct = +k; });
    Object.entries(RANGES).forEach(([k, u]) => { $(k).value = S[k]; $(k + '-o').textContent = S[k] + u; });
    const g = gapFor(price.value || 0, S.amount);
    $('dev-f').hidden = S.structure !== 'dev'; setMoney('devCost', g.devCost); setMoney('equity', g.equity);
    $('dev-note').innerHTML = S.devCost == null && S.equity == null ? 'Placeholder: $100,000 above the price, as in your example. Replace with a real budget.' : '<button class="link" type="button" data-do="dev-reset">Back to the placeholder</button>';
    const units = ty().units; $('rent-f').hidden = units === 1; $('rentOn').checked = S.rentOn;
    $('rentedUnits').innerHTML = Array.from({ length: units }, (_, i) => `<option>${i}</option>`).join(''); $('rentedUnits').value = S.rentedUnits == null ? units - 1 : S.rentedUnits;
    setMoney('rentPerUnit', S.rentPerUnit); setMoney('insurance', S.insurance); setMoney('price', price.value);
    $('price-label').textContent = price.interim || price.edited ? 'Price' : '2024 Estimated Median Property Price';
    $('price-note').innerHTML = price.edited ? `<span class="tag warn">Your price</span> <button class="link" type="button" data-do="price-reset">Back to the reference price</button>`
      : price.interim ? `<span class="tag warn">Interim price</span> Taken from your current calculator, not the workbook median.`
      : price.value == null ? `<span class="tag bad">No price</span> No recorded sales of this type here. Enter a price to continue.`
      : `<span class="tag">${n0(price.count)} sale${price.count === 1 ? '' : 's'}</span> ${warn(price.count)}${units > 2 ? ' Three- and four-unit sales combined.' : ''}`;
  }
  const warn = n => { const s = T.sample(n); return s && s.level !== 'ok' && n > 0 ? `<span class="tag ${s.level === 'low' ? 'warn' : 'bad'}">${s.text}</span>` : ''; };

  /* ---------- main panels ---------- */
  function render() {
    const type = ty(), place = here(), price = priceOf(type, place);
    controls(price);
    $('data-status').innerHTML = D.tracts ? (D.validation.some(v => v.status === 'fail') ? '<span class="tag bad">Workbook loaded, some checks failed</span>' : '<span class="tag ok">Workbook loaded</span>') : '<span class="tag warn">Community totals only. Workbook not loaded</span>';
    const s = run(type, place, S.amount), base = run(type, place, 0);
    if (!s || !s.pick) {
      $('headline').textContent = s ? 'This result needs income counts that are missing from the workbook.' : `No ${type.noun} price is available for ${place.name}.`;
      $('sub').textContent = s ? 'Missing counts are kept as missing, never treated as zero.' : 'The workbook has no recorded sales of this type here. Enter a price on the left to test one.';
      ['kpis', 'elig', 'income', 'scen', 'steps', 'payment', 'rentcmp', 'dev-out', 'gapchart', 'gap-key'].forEach(i => { $(i).innerHTML = ''; });
      ['inc-lead', 'gap-lead', 'target-out'].forEach(i => { $(i).textContent = ''; }); $('rentcmp-h').textContent = 'Rent from other units';
      types(place); tracts(); return;
    }
    const r = s.pick, b0 = base.pick, unc = r === s.both ? null : r.byBin.filter(b => b.status === 'uncertain')[0];
    const where = S.geo === 'all' ? 'North Lawndale' : place.name;
    const cnt = r.conservative === r.upper ? n0(r.upper) : `${n0(r.conservative)} to ${n0(r.upper)}`;
    $('headline').textContent = `${cnt} of ${n0(r.total)} ${where} ${popWord()} could potentially afford a ${homeWord(price.value).replace(/-/g, '\u2011')}${S.amount ? ` with ${usd(S.amount)} of the gap covered` : ''}.`;
    const ub = A.BINS5.find(b => A.classify(b, s.required) === 'uncertain');
    $('sub').textContent = `It takes about ${usd(s.required)} a year at ${S.thresholdPct}% of income. ` + (ub ? `That falls inside the ${ub.label} income group, so its ${n0(r.uncertain)} households are counted as uncertain.` : 'That sits on the edge of an income group, so no households are uncertain.');
    const step = nextStep(type, price.value, base.required);
    const dc = r.conservative - b0.conservative, du = r.upper - b0.upper;
    const kpi = (l, v, t) => `<div class="kpi"><p>${l}</p><strong>${v}</strong><small>${t}</small></div>`;
    $('kpis').innerHTML = kpi('Potentially eligible', range(r), r.uncertain ? 'Clear count to upper bound' : 'No uncertainty at this income') + kpi('Potentially priced out', n0(r.ineligible), r.uncertain ? `Up to ${n0(r.ineligible + r.uncertain)} if none of the uncertain qualify` : pct(r.ineligible / r.total) + ' of the group')
      + kpi('Uncertain', n0(r.uncertain), ub && r.uncertain ? `Income group ${ub.short}` : 'None') + kpi('Eligibility rate', r.uncertain ? pct(r.conservative / r.total) + '–' + pct(r.upper / r.total) : pct(r.upper / r.total), `of ${n0(r.total)} ${popWord()}`)
      + kpi('Added by the gap amount', S.amount ? (dc || du ? `+${n0(dc)}` : '0') : '0', S.amount ? (dc || du ? `clearly eligible; upper bound +${n0(du)}` : step ? `No change until ${usd(step)}` : 'No change at this amount') : step ? `First change at ${usd(step)}` : 'Choose a gap amount');

    const bars = [['Renter households', s.renter], ['Existing owner households', s.owner]].filter((x, i) => S.pop === 'both' || (S.pop === 'renter') === (i === 0));
    if (S.pop === 'both') bars.push(['Combined', s.both]);
    V.eligibility($('elig'), bars);
    $('inc-lead').textContent = `Each column is one Census income group. The income needed is ${usd(s.required)}, and a group is uncertain when that figure falls inside it.`;
    V.incomes($('income'), [['Renter households', s.renter], ['Existing owner households', s.owner]]);

    /* gap scenarios */
    const amounts = AMOUNTS.concat(S.custom && !AMOUNTS.includes(S.amount) ? [S.amount] : []).sort((a, b) => a - b);
    const list = amounts.map(a => run(type, place, a));
    const first = nextStep(type, price.value, base.required) || 0;
    const maxA = Math.min(Math.max(150000, S.amount * 1.15, first * 1.2), Math.max(150000, gapFor(price.value, 0).devCost)), pts = [];
    for (let a = 0; a <= maxA; a += 500) { const q = run(type, place, a); pts.push({ amount: a, r: q.pick, required: q.required }); }
    drawCurve = () => V.gapCurve($('gapchart'), pts, S.amount, { pick: v => { S.custom = !AMOUNTS.includes(v); S.amount = v; if (S.custom) S.customAmount = v; render(); } });
    $('gap-key').innerHTML = `<span><i class="ok"></i>Clearly eligible ${popWord()}</span><span><i class="mid"></i>Uncertain, up to the upper bound</span>`;
    drawCurve();
    const dv = s.dev;
    $('gap-lead').textContent = S.structure === 'dev' ? `The first ${usd(dv.shortfallBefore)} only closes the difference between the ${usd(dv.devCost)} cost and the sale price. The buyer's price falls, and more households qualify, only beyond that.`
      : S.structure === 'down' ? 'The sale price and its taxes stay the same. The amount shrinks the loan, and PMI ends once the loan is 80% of the price or less.'
      : 'Counts move in steps, not smoothly, because the Census reports incomes in groups. Two nearby amounts can give the same count.';
    $('scen').innerHTML = table(['Gap amount', 'Original price', 'Target sale price', 'Mortgage', 'Monthly PITI + PMI', 'PMI / mo', 'Income needed', 'Clearly eligible', 'Upper bound', 'Uncertain', 'Priced out', 'Added, clear', 'Added, upper'],
      list.map(q => ({ cls: q.amount === S.amount ? 'on' : '', c: [`<b>${usd(q.amount)}</b>`, usd(q.price), usd(q.adjusted), usd(q.loan), usd(q.cost.total), usd(q.cost.pmi), `<b>${usd(q.required)}</b>`, n0(q.pick.conservative), n0(q.pick.upper), n0(q.pick.uncertain), n0(q.pick.ineligible), plus(q.pick.conservative - b0.conservative), plus(q.pick.upper - b0.upper)] })));
    $('dev-out').innerHTML = !dv ? '' : devPanel(dv);
    $('steps').innerHTML = table(['To bring this group fully in', 'Gap amount', 'Sale price then', 'Renters clearly eligible', 'Owners clearly eligible'],
      [75000, 50000, 25000].map(f => { const a = G.gapForIncome(price.value, type.units, S, gapFor(price.value, 0), f); const i = A.BINS5.findIndex(b => b.lo === f);
        if (a == null) return { c: [A.BINS5[i].label, 'Not reachable', '', '', ''] };
        const up = Math.ceil(a / 100) * 100, q = G.scenario(price.value, type.units, S, gapFor(price.value, up));
        return { c: [A.BINS5[i].label, a === 0 ? 'Already in' : `<b>${usd(up)}</b>`, usd(q.adjusted), clear(place.renter, f), clear(place.owner, f)] }; }));
    const tg = S.target == null ? Math.max(10000, price.value - 50000) : S.target; setMoney('target', tg);
    const need = tg >= price.value ? 0 : G.gapForPrice(price.value, type.units, S, gapFor(price.value, 0), tg);
    $('target-out').innerHTML = need == null ? (S.structure === 'down' ? 'Down payment help does not change the sale price. Choose another structure to solve for one.' : 'That price cannot be reached with this structure.')
      : need === 0 ? 'The reference price is already at or below this.' : `Takes <b>${usd(Math.round(need))}</b>. ` + (S.structure === 'dev' ? `That is ${usd(dv.shortfallBefore)} to close the cost difference, then the price reduction.` : 'Every dollar lowers the price in this structure.');

    payment(s); rentCompare(type, place, s); types(place); tracts();
  }
  let drawCurve = () => {}, drawMap = () => {};

  function nextStep(type, price, required) {
    const f = [100000, 75000, 50000, 25000].find(v => v < required - .01); if (!f) return null;
    const hit = G.gapForIncome(price, type.units, S, gapFor(price, 0), f);
    return hit ? Math.ceil(hit / 100) * 100 : null;
  }

  function devPanel(d) {
    const short = d.unfunded > 1;
    return `<h3>Developer-side funding and repayment at ${usd(d.contribution)}</h3><div class="two"><dl>
      <dt>Development cost</dt><dd>${usd(d.devCost)}</dd><dt>SFF contribution</dt><dd>${usd(d.contribution)}</dd><dt>Developer equity</dt><dd>${usd(d.equity)}</dd><dt>Other financing needed</dt><dd>${usd(d.other)}</dd><dt class="t">Target sale price</dt><dd class="t">${usd(d.target)}</dd></dl>
      <dl><dt>Net sale proceeds</dt><dd>${usd(d.proceeds)}</dd><dt>Repaid to other financing</dt><dd>${usd(d.toOther)}</dd><dt>Returned to the developer</dt><dd>${usd(d.toEquity + d.surplus)}</dd><dt>Recoverable capital for SFF</dt><dd>${usd(d.toSff)}</dd><dt class="t">SFF capital not recovered</dt><dd class="t">${usd(d.unrecovered)}</dd></dl></div>
      ${short ? `<p class="note bad">Still short by ${usd(d.unfunded)}: at this sale price the other financing and developer equity are not fully repaid.</p>` : ''}
      <p class="fine">Capital is assumed to be out for ${d.months} months, until sale. Recovery depends on the repayment order you choose and on actual contract terms. Interest during construction belongs in the development cost.</p>`;
  }

  function payment(s) {
    const c = s.cost, P = [['Principal and interest', c.principalInterest, '#2B5CE6'], ['Property taxes', c.tax, '#6C8CF0'], ['Insurance', c.insurance, '#A9BCF7'], ['PMI', c.pmi, '#8A93A6']];
    $('payment').innerHTML = `<p class="big">${usd(c.total)} <small>a month</small></p><div class="pay" aria-hidden="true">${P.filter(p => p[1] > .5).map(p => `<div style="flex:${p[1]} 1 0;background:${p[2]}" data-tip="${p[0]} ${usd(p[1])}"></div>`).join('')}</div>
      <dl>${P.map(p => `<dt><i style="background:${p[2]}"></i>${p[0]}</dt><dd>${usd(p[1])}</dd>`).join('')}<dt class="t">Mortgage amount</dt><dd class="t">${usd(s.loan)}</dd><dt>Income needed at ${S.thresholdPct}%</dt><dd>${usd(s.required)} a year</dd></dl>
      <p class="fine">Leaves out HOA fees, utilities, maintenance, other debts and other ownership costs.</p>`;
  }

  function rentCompare(type, place, s) {
    if (type.units === 1) { const alt = run(type, place, S.amount, { thresholdPct: 28 }), main = run(type, place, S.amount, { thresholdPct: 30 });
      $('rentcmp-h').textContent = '30% and 28% of income compared';
      $('rentcmp').innerHTML = `<p class="lead">30% is the primary threshold. 28% is a stricter test that lenders often cite.</p><div class="scroll"><table>${table(['', 'At 30%', 'At 28%'], [['Income needed', q => usd(q.required)], ['Renters, range', q => range(q.renter)], ['Owners, range', q => range(q.owner)]].map(([l, f]) => ({ c: [l, f(main), f(alt)] })))}</table></div>`; return; }
    const off = run(type, place, S.amount, { rentOn: false }), on = run(type, place, S.amount, { rentOn: true });
    $('rentcmp-h').textContent = 'With and without rent from other units';
    $('rentcmp').innerHTML = `<p class="lead">The buyer lives in one unit and rents ${on.rent.rented} at ${usd(S.rentPerUnit)}. ${usd(on.rent.counted)} a month is counted as income.</p><div class="scroll"><table>${table(['', 'Without rent', 'With rent'], [['Income needed', q => `<b>${usd(q.required)}</b>`], ['Renters, range', q => range(q.renter)], ['Owners, range', q => range(q.owner)]].map(([l, f]) => ({ c: [l, f(off), f(on)] })))}</table></div>
      <p class="fine">The rest of this page uses the ${S.rentOn ? 'with-rent' : 'without-rent'} figures. <button class="link" type="button" data-do="rent-toggle">Switch</button><br>Rent is not guaranteed. Lenders set their own rules and ask for documentation.</p>`;
  }

  function types(place) {
    $('types-lead').textContent = `${place.name}${S.amount ? `, with ${usd(S.amount)} of the gap covered` : ', no gap covered'}. Three- and four-unit buildings share one reference price because their sales are combined.`;
    $('types').innerHTML = table(['Property type', D.interimPrices ? 'Interim price' : '2024 estimated median price', 'Sales', 'Income needed', 'Income needed with rent', 'Renters, range', 'Owners, range', 'Renters with rent', 'Owners with rent'],
      T.TYPES.map(t => { const p = priceOf(t, place), a = run(t, place, S.amount, { rentOn: false, rentedUnits: null }), b = t.units > 1 ? run(t, place, S.amount, { rentOn: true, rentedUnits: null }) : null;
        return { cls: t.key === S.type ? 'on' : '', c: [`<b>${t.label}</b>`, p.value == null ? 'No sales' : usd(p.value) + (p.edited ? ' <small>your price</small>' : ''), p.count == null ? 'n/a' : `${n0(p.count)} ${warn(p.count)}`, a ? usd(a.required) : 'n/a', b ? usd(b.required) : '', a ? range(a.renter) : 'n/a', a ? range(a.owner) : 'n/a', b ? range(b.renter) : '', b ? range(b.owner) : ''] }; }));
  }

  /* ---------- tracts ---------- */
  const METRICS = { upper: ['Upper-bound eligible households', n0], conservative: ['Clearly eligible households', n0], share: ['Upper-bound eligibility rate', pct], price: ['2024 estimated median price', usdK], count: ['Number of sales', n0] };
  function tractRows(type) {
    return D.tracts.map(t => { const p = priceOf(type, t), s = run(type, t, S.amount), b = run(type, t, 0), r = s && s.pick, o = T.sum(t.owner), q = T.sum(t.renter);
      return { t, name: t.number, total: o == null || q == null ? null : o + q, owners: o, renters: q, price: p.value, count: p.count || 0, required: s && s.required, conservative: r ? r.conservative : null, upper: r ? r.upper : null, share: r ? r.upper / r.total : null, out: r ? r.ineligible : null, added: r && b.pick ? r.conservative - b.pick.conservative : null }; });
  }
  function tracts() {
    const el = $('tract-body');
    if (!D.tracts) {
      el.innerHTML = `<p class="lead">Tract results need the household counts and prices in your workbook. Load it here and the map, rankings, price comparison and table fill in.</p>
        <div class="two" style="margin-top:14px;align-items:start"><div class="mapwrap"><svg id="map" role="img" aria-label="Map of the 14 North Lawndale census tracts"></svg><div id="map-key"></div><p class="fine">Boundaries: U.S. Census Bureau, 2020 tracts.</p></div>
        <div class="drop" id="drop"><h3 style="margin:0">Load the workbook</h3><p>North_Lawndale_2024_14_Tracts_ACS_and_Sales.xlsx</p><label class="btn">Choose file<input type="file" id="file" accept=".xlsx"></label><p class="fine">Or drop it here. It is read in your browser and is not uploaded anywhere. Totals, tract ids, sales counts and medians are checked as it loads.</p>${loadError ? `<p class="note bad">${esc(loadError)}</p>` : ''}</div></div>`;
      bindFile();
      drawMap = () => V.map($('map'), $('map-key'), {}, { tip: (i, n) => n + '\nLoad the workbook for results', fmt: n0 });
      return drawMap();
    }
    const type = ty(), all = tractRows(type), M = METRICS[metric];
    const rows = all.filter(r => r.count >= minSales).sort((a, b) => a[sort.k] == null ? 1 : b[sort.k] == null ? -1 : (a[sort.k] < b[sort.k] ? -1 : a[sort.k] > b[sort.k] ? 1 : 0) * sort.d);
    const H = [['name', 'Tract'], ['total', 'Households'], ['owners', 'Owners'], ['renters', 'Renters'], [null, 'Type'], ['price', '2024 estimated median price'], ['count', 'Sales'], ['required', 'Income needed'], ['conservative', 'Clearly eligible'], ['upper', 'Upper bound'], ['out', 'Priced out'], ['added', 'Added by gap']];
    const mx = Math.max(...all.map(r => r.price || 0)), fails = D.validation.filter(v => v.status === 'fail').length;
    el.innerHTML = `<p class="lead">Each tract uses its own estimated median price for a ${type.noun}. Results are for ${popWord()}${S.amount ? ` with ${usd(S.amount)} of the gap covered` : ''}. Select a tract to open it above.</p>
      ${fails ? `<p class="note bad">${fails} workbook check${fails > 1 ? 's' : ''} did not pass. See the data check at the bottom of the page.</p>` : ''}
      <div class="bar"><label>Map shows<select id="metric">${Object.entries(METRICS).map(([k, v]) => `<option value="${k}"${k === metric ? ' selected' : ''}>${v[0]}</option>`).join('')}</select></label><label>Table includes<select id="minSales">${[[0, 'All tracts'], [5, '5 or more sales'], [10, '10 or more sales']].map(([k, l]) => `<option value="${k}"${k === minSales ? ' selected' : ''}>${l}</option>`).join('')}</select></label>${S.geo !== 'all' ? '<button class="btn alt" type="button" id="clear">Back to all North Lawndale</button>' : ''}</div>
      <div class="two" style="margin-top:14px;align-items:start"><div class="mapwrap"><svg id="map" role="group" aria-label="Map of the 14 census tracts"></svg><div id="map-key"></div><p class="fine">${M[0]}. Boundaries: U.S. Census Bureau, 2020 tracts.</p></div>
      <div><h3 style="margin-top:0">2024 estimated median price, ${type.units > 2 ? 'three- and four-unit combined' : type.label.toLowerCase()}</h3><div class="prices">${all.slice().sort((a, b) => (b.price || 0) - (a.price || 0)).map(r => `<div class="${r.count < 10 ? 'lowN' : ''}"><span>${r.t.name.replace('Tract ', '')}</span><div class="b">${r.price == null ? '' : `<i style="width:${r.price / mx * 100}%"></i>`}</div><span>${r.price == null ? 'No sales' : `<b>${usdK(r.price)}</b>, ${r.count} sale${r.count === 1 ? '' : 's'}`}</span></div>`).join('')}</div><p class="fine">Pale bars rest on fewer than 10 sales and can swing widely.</p></div></div>
      <h3>Tract comparison</h3><div class="scroll"><table id="ttable"><thead><tr>${H.map(([k, l]) => `<th scope="col"${k === sort.k ? ` aria-sort="${sort.d < 0 ? 'descending' : 'ascending'}"` : ''}>${k ? `<button type="button" data-k="${k}">${l}${k === sort.k ? (sort.d < 0 ? ' ↓' : ' ↑') : ''}</button>` : l}</th>`).join('')}</tr></thead><tbody>${bodyRows(rows.map(r => ({ cls: 'pick' + (r.t.geoid === S.geo ? ' on' : ''), id: r.t.geoid, c: [`<button class="link" type="button">${r.t.name}</button>`, n0(r.total), n0(r.owners), n0(r.renters), type.label, r.price == null ? 'No sales' : usd(r.price), `${r.count} ${warn(r.count)}`, usd(r.required), n0(r.conservative), n0(r.upper), n0(r.out), r.added == null ? 'n/a' : plus(r.added)] })))}</tbody></table></div>
      <h3>Where the opportunities are: upper-bound eligible ${popWord()} by tract and type</h3><div class="scroll"><table id="matrix"></table></div><p class="fine">Darker means more households. Three-unit and four-unit use the same price and differ only when rent is counted. An asterisk marks fewer than 10 sales.</p>
      <div class="bar"><label class="btn alt">Load a different file<input type="file" id="file" accept=".xlsx"></label>${D.loaded && !/claude/.test(location.hostname) && origin !== 'null' ? '<button class="btn alt" type="button" id="save">Download data.js</button>' : ''}</div>${D.loaded ? '<p class="fine">Loaded for this visit only. To make it permanent, replace data/data.js in the repository with the downloaded file.</p>' : ''}${loadError ? `<p class="note bad">${esc(loadError)}</p>` : ''}`;
    const mat = D.tracts.map(t => T.TYPES.map(k => { const q = run(k, t, S.amount); return q && q.pick ? { v: q.pick.upper, n: priceOf(k, t).count || 0 } : null; }));
    const hi = Math.max(1, ...mat.flat().map(x => x ? x.v : 0)), shade = v => Math.min(4, Math.floor(v / hi * 5));
    $('matrix').innerHTML = table(['Tract'].concat(T.TYPES.map(k => k.label)), D.tracts.map((t, i) => ({ c: [t.name].concat(mat[i].map(x => x ? `<div class="heat" style="background:${V.RAMP[shade(x.v)]};color:${shade(x.v) > 2 ? '#fff' : '#191C20'}">${n0(x.v)}${x.n < 10 ? '*' : ''}</div>` : 'No sales')) })));
    $('metric').onchange = e => { metric = e.target.value; tracts(); }; $('minSales').onchange = e => { minSales = +e.target.value; tracts(); };
    if ($('clear')) $('clear').onclick = () => setGeo('all');
    $('ttable').onclick = e => { const h = e.target.closest('[data-k]'), tr = e.target.closest('tr[data-id]');
      if (h) { const k = h.dataset.k; sort = { k, d: sort.k === k ? -sort.d : k === 'name' ? 1 : -1 }; tracts(); } else if (tr) setGeo(tr.dataset.id); };
    if ($('save')) $('save').onclick = () => { const o = SFF.workbook.slim(D); delete o.loaded; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([`/* GENERATED from ${D.source.replace(/\*\//g, '')} in the browser. */\nSFF.DATA = ${JSON.stringify(o)};\n`], { type: 'text/javascript' })); a.download = 'data.js'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
    bindFile();
    const vals = Object.fromEntries(all.map(r => [r.t.geoid, metric === 'count' ? r.count : r[metric]]));
    drawMap = () => V.map($('map'), $('map-key'), vals, { selected: S.geo, fmt: M[1], pick: id => setGeo(id === S.geo ? 'all' : id),
      tip: (id, n) => { const r = all.find(x => x.t.geoid === id); return `${n}\n${r.price == null ? 'No recorded sales of this type' : `${usd(r.price)}, ${r.count} sales\nIncome needed ${usd(r.required)}\nEligible ${r.conservative == null ? 'n/a' : range(r)}`}`; } });
    drawMap();
  }

  async function take(file) {
    if (!file) return;
    try { const d = await SFF.workbook.load(await file.arrayBuffer(), file.name); D = SFF.workbook.slim(d); D.loaded = true; loadError = ''; S.price = null; S.geo = 'all'; methods(); }
    catch (e) { loadError = e.message || 'The file could not be read.'; }
    render();
  }
  function bindFile() {
    $('file').onchange = e => take(e.target.files[0]);
    const d = $('drop'); if (!d) return;
    d.ondragover = e => { e.preventDefault(); d.classList.add('over'); }; d.ondragleave = () => d.classList.remove('over'); d.ondrop = e => { e.preventDefault(); d.classList.remove('over'); take(e.dataTransfer.files[0]); };
  }

  function methods() {
    const mark = { pass: ['ok', 'Pass'], fail: ['bad', 'Fail'], note: ['warn', 'Check'] };
    $('methods').innerHTML = `<p class="lead">These are modeled counts of households whose income reaches a threshold. They are not confirmed buyers, forecasts of renters moving to ownership, or mortgage approvals.</p>
      <details open><summary>Three different tests that are easy to mix up</summary><ul><li><b>Housing cost burden</b> looks at what a household pays now. HUD counts housing costs above 30% of income as a burden and above 50% as a severe burden.</li><li><b>Mortgage qualification</b> is a lender's decision based on credit, debts, savings and documents.</li><li><b>Modeled purchase affordability</b>, used here, asks only whether income is enough to keep this home's monthly cost within the share you set.</li></ul></details>
      <details><summary>How the numbers are calculated</summary><ul><li>Monthly cost = principal and interest on a standard amortizing loan + property tax + insurance + PMI when the loan is above 80% of the price.</li><li>Income needed = (monthly cost ÷ housing share − counted rent) × 12.</li><li>A group is eligible when its lowest income reaches that figure, priced out when its highest does not, and uncertain otherwise. No group is ever split.</li><li>The top group has no upper limit, so above $100,000 it stays uncertain.</li><li>Owners and renters are separate households, so the combined count never counts one twice. Counts for different property types overlap and must not be added.</li></ul></details>
      <details><summary>What is data, what is assumed</summary><ul><li><b>Source data:</b> 2024 ACS household counts by income and tenure; recorded property sales; Census tract boundaries.</li><li><b>Estimates:</b> median property prices come from the workbook's full set of recorded sales, not from calendar-year 2024 sales alone.</li><li><b>Assumptions you can edit:</b> everything in the left panel.</li><li><b>Illustrative scenarios:</b> every gap amount and structure. Real terms depend on contracts, funding and repayment priority.</li><li><b>Not yet included:</b> finer income groups, savings for a down payment, and equity that current owners already hold.</li></ul></details>
      <details><summary>Limits to keep in mind</summary><ul><li>Credit score and debt-to-income ratio affect real lending decisions and are not modeled.</li><li>Property tax varies by parcel and exemption, and insurance varies by home.</li><li>PMI depends on credit score, loan-to-value ratio, loan type, coverage and lender. The rate here is illustrative.</li><li>Medians built on few sales are unstable. Fewer than 5 sales are marked very few, and fewer than 10 are marked few.</li><li>ACS counts are survey estimates with margins of error, which are widest for single tracts.</li></ul></details>
      <details${D.validation && D.validation.some(v => v.status === 'fail') ? ' open' : ''}><summary>Data check</summary>${D.validation ? `<p>${esc(D.source)}</p><div class="scroll"><table>${table(['Check', 'Result', 'Detail'], D.validation.map(v => ({ c: [esc(v.name), `<span class="tag ${mark[v.status][0]}">${mark[v.status][1]}</span>`, `<div class="l" style="white-space:normal;min-width:220px">${esc(v.detail)}</div>`] })))}</table></div>`
        : '<p>The workbook has not been loaded. Community totals come from the project brief and agree with the household and renter counts already in your calculator. Prices are the current calculator\'s and are marked interim.</p>'}</details>`;
  }

  V.bindTip(document.body);
  const params = new URLSearchParams(location.search); if (params.has('embed')) document.body.classList.add('embed');
  methods(); render();
  let lastW = 0; const redraw = new ResizeObserver(() => { const w = $('gapchart').clientWidth; if (w !== lastW) { lastW = w; drawCurve(); drawMap(); } }); redraw.observe(document.querySelector('main'));
  if (window.parent !== window) { const shell = document.querySelector('.shell'); const post = () => parent.postMessage({ type: 'affordability-height', height: Math.ceil(shell.getBoundingClientRect().height) }, '*'); const sized = new ResizeObserver(post); sized.observe(shell); post(); }
})();
