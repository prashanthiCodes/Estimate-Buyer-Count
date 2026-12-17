/* State, controls and rendering. All results come from the calculation modules; nothing is hardcoded here. */
(function () {
  'use strict';
  const { $, n0, usd, usdK, pct } = SFF.viz, V = SFF.viz, T = SFF.tracts, A = SFF.afford, D = SFF.DATA;
  const AMOUNTS = [0, 25000, 50000, 75000, 100000];
  const DEF = () => ({ geo: 'all', type: 'sf', pop: 'renter', price: null, amount: 0, custom: false, customAmount: 125000,
    ratePct: 6.5, years: 30, downPct: 5, taxPct: 1.5, insurance: 1700, pmiPct: .75, thresholdPct: 30,
    rentOn: false, rentedUnits: null, rentPerUnit: 1530, vacancyPct: 0, collectionPct: 0, treatmentPct: 75 });
  let S = DEF();
  const POPS = { renter: 'Renters', owner: 'Existing owners', both: 'Both' };
  const GROUPS = { renter: ['Renter households', 'renter'], owner: ['Existing owner households', 'existing owner'] };

  const problems = T.verify(D); if (problems.length) console.error('Data check:', problems);

  const ty = () => T.TYPES.find(t => t.key === S.type);
  function priceOf(type, place) {
    const p = place.prices[type.price];
    return S.price != null ? { value: S.price, count: p.count, edited: true } : { value: p.median, count: p.count };
  }
  /* over: temporary changes to the assumptions, used for the with and without rent comparison */
  function run(type, place, price, amount, over) {
    const a = Object.assign({}, S, { rentedUnits: S.rentedUnits == null ? type.rented : S.rentedUnits }, over);
    const s = SFF.gap.scenario(price, type.units, a, amount);
    s.renter = A.count(place.renter, s.required); s.owner = A.count(place.owner, s.required);
    return s;
  }
  /* the one eligible count shown anywhere: income groups that meet the required income in full */
  const elig = r => r ? r.conservative : null;
  const shown = () => S.pop === 'both' ? ['renter', 'owner'] : [S.pop];
  const table = (h, rows) => `<thead><tr>${h.map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr${r.on ? ' class="on"' : ''}>${r.c.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>`;
  const plus = v => v == null ? 'n/a' : v > 0 ? `<span class="g">+${n0(v)}</span>` : '0';
  /* one line per selected population; labelled when both are shown, so the two are never merged by accident */
  const each = f => shown().map(k => S.pop === 'both' ? `<span class="ln"><small>${k === 'renter' ? 'Renters' : 'Owners'}</small>${f(k)}</span>` : f(k)).join('');

  /* ---------- controls ---------- */
  const seg = (id, items, val, fn) => { $(id).innerHTML = items.map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${String(k) === String(val)}">${l}</button>`).join('');
    $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.v; fn(k); render(); const again = [...$(id).children].find(x => x.dataset.v === k); if (again) again.focus(); }; };
  const money = s => { const v = parseInt(String(s).replace(/[^0-9]/g, ''), 10); return isFinite(v) ? Math.min(v, 5e6) : null; };
  const setMoney = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v == null ? '' : n0(v); };
  const RANGES = ['thresholdPct', 'ratePct', 'downPct', 'taxPct', 'pmiPct', 'vacancyPct', 'collectionPct', 'treatmentPct'];
  RANGES.forEach(k => $(k).addEventListener('input', () => { S[k] = +$(k).value; render(); }));
  /* leaving a field only tidies its own text: redrawing the buttons here would swallow the click that caused it */
  const onMoney = (id, fn, get) => { $(id).addEventListener('input', () => { fn(money($(id).value)); render(); }); $(id).addEventListener('blur', () => { const v = get(); $(id).value = v == null ? '' : n0(v); }); };
  onMoney('price', v => { S.price = v || null; }, () => priceOf(ty(), T.place(D, S.geo)).value);
  onMoney('custom', v => { S.customAmount = v || 0; S.amount = S.customAmount; }, () => S.customAmount);
  onMoney('rentPerUnit', v => { S.rentPerUnit = v || 0; }, () => S.rentPerUnit); onMoney('insurance', v => { S.insurance = v || 0; }, () => S.insurance);
  $('rentOn').addEventListener('change', () => { S.rentOn = $('rentOn').checked; render(); });
  $('rentedUnits').addEventListener('change', () => { S.rentedUnits = +$('rentedUnits').value; render(); });
  $('geo').innerHTML = '<option value="all">All North Lawndale</option>' + T.TRACTS.map(t => `<option value="${t.geoid}">${t.name}</option>`).join('');
  $('geo').addEventListener('change', () => { S.geo = $('geo').value; S.price = null; render(); });
  $('reset').addEventListener('click', () => { S = DEF(); render(); });
  $('price-note').addEventListener('click', e => { if (e.target.closest('button')) { S.price = null; render(); } });
  const pickAmount = k => { S.custom = k === 'c'; S.amount = S.custom ? S.customAmount : +k; };
  $('scen').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { const k = b.dataset.v; pickAmount(k); render(); $('scen').querySelector(`[data-v="${k}"]`).focus(); } });

  function controls(price) {
    const units = ty().units;
    $('geo').value = S.geo;
    seg('type', T.TYPES.map(t => [t.key, t.label]), S.type, k => { S.type = k; S.price = null; S.rentedUnits = null; });
    seg('pop', Object.entries(POPS), S.pop, k => { S.pop = k; });
    seg('amt', AMOUNTS.map(a => [a, usdK(a)]).concat([['c', 'Custom']]), S.custom ? 'c' : S.amount, pickAmount);
    $('custom-f').hidden = !S.custom; setMoney('custom', S.customAmount);
    seg('years', [[15, '15 yr'], [20, '20 yr'], [30, '30 yr']], S.years, k => { S.years = +k; });
    seg('thr', [[30, '30%'], [28, '28%']], S.thresholdPct, k => { S.thresholdPct = +k; });
    RANGES.forEach(k => { $(k).value = S[k]; $(k + '-o').textContent = S[k] + '%'; });
    $('rent-f').hidden = units === 1; $('rentOn').checked = S.rentOn; $('rent-in').hidden = !S.rentOn;
    $('rentedUnits').innerHTML = Array.from({ length: units }, (_, i) => `<option>${i}</option>`).join(''); $('rentedUnits').value = S.rentedUnits == null ? ty().rented : S.rentedUnits;
    setMoney('rentPerUnit', S.rentPerUnit); setMoney('insurance', S.insurance); setMoney('price', price.value);
    const few = T.sample(price.count), src = `sale${price.count === 1 ? '' : 's'}`;
    $('price-label').textContent = price.edited ? 'Property price' : '2024 Median Price';
    $('price-note').innerHTML = price.edited ? 'Your price. <button class="link" type="button">Use the median</button>'
      : price.value == null ? 'No recorded sales of this type here. Enter a price.'
      : `Based on ${n0(price.count)} ${src}.${few.level !== 'ok' ? ` <span class="tag warn">${few.text}</span>` : ''}`;
  }

  /* ---------- results ---------- */
  function render() {
    const type = ty(), place = T.place(D, S.geo), price = priceOf(type, place);
    controls(price);
    $('results').classList.toggle('nodata', price.value == null);
    if (price.value == null) { $('headline').textContent = `No ${type.noun} sales are recorded in ${place.name}. Enter a property price to see results.`; return; }

    const s = run(type, place, price.value, S.amount), base = run(type, place, price.value, 0);
    const where = S.geo === 'all' ? 'North Lawndale' : place.name;
    const who = shown().map(k => `${s[k] ? n0(elig(s[k])) : 'an unknown number of'} ${GROUPS[k][1]}`).join(' and ');
    const text = `${S.amount ? `With a ${usd(S.amount)} gap amount, ` : ''}${who} households in ${where} could potentially afford this ${type.noun.replace(/-/g, '\u2011')}.`;
    $('headline').textContent = text;

    const step = (l, v, c) => `<div${c ? ` class="${c}"` : ''}><dt>${l}</dt><dd>${v}</dd></div>`;
    $('chain').innerHTML = step('Property price', usd(s.price)) + step('Gap amount', (S.amount ? '−' : '') + usd(s.amount)) + step('Adjusted purchase price', usd(s.adjusted)) + step('Monthly cost', usd(s.cost.total)) + step('Required annual income', usd(s.required), 'key-fig');
    $('cap').hidden = !s.capped;

    const gain = k => s[k] && base[k] ? elig(s[k]) - elig(base[k]) : null;
    const all = S.pop === 'both' ? A.combine(s.renter, s.owner) : null, complete = s.renter && s.owner;
    const kpi = (l, f, note) => `<div class="kpi"><p>${l}</p><strong>${each(f)}</strong><small>${note}</small></div>`;
    const comb = f => all && complete ? 'Combined: ' + f(all) : '';
    $('kpis').innerHTML = kpi('Potentially eligible households', k => n0(elig(s[k])), comb(r => n0(elig(r))) || 'Meet the required income')
      + kpi('Not yet eligible households', k => n0(s[k] && s[k].ineligible), comb(r => n0(r.ineligible)) || 'Below the required income')
      + kpi('Eligibility rate', k => s[k] ? pct(elig(s[k]) / s[k].total) : 'n/a', comb(r => pct(elig(r) / r.total)) || `of ${n0(s[S.pop] && s[S.pop].total)} households`)
      + kpi('Additional eligible from gap', k => plus(gain(k)), !S.amount ? 'Choose a gap amount' : all && complete ? `Combined: +${n0(gain('renter') + gain('owner'))}` : 'Compared with $0');

    V.eligibility($('elig'), shown().map(k => [GROUPS[k][0], s[k]]));
    $('inc-need').textContent = usd(s.required);
    V.incomes($('income'), ['renter', 'owner'].map(k => [GROUPS[k][0], s[k]]));
    scenarios(type, place, price.value); monthly(s); rentCompare(type, place, price.value);
  }

  function scenarios(type, place, price) {
    const list = AMOUNTS.map(a => ({ key: String(a), q: run(type, place, price, a) })).concat([{ key: 'c', q: run(type, place, price, S.customAmount) }]);
    const base = list[0].q, sel = S.custom ? 'c' : String(S.amount), add = (q, k) => q[k] && base[k] ? elig(q[k]) - elig(base[k]) : null;
    V.scenarios($('gapchart'), shown().map(k => [GROUPS[k][0], list.map(x => ({ key: x.key, amount: x.q.amount, required: x.q.required, n: elig(x.q[k]), added: add(x.q, k) }))]), sel);
    $('scen').innerHTML = table(['Gap amount', 'Adjusted purchase price', 'Mortgage amount', 'Monthly cost', 'Required annual income', 'Eligible renters', 'Eligible owners', S.pop === 'both' ? 'Additional eligible' : `Additional eligible (${S.pop === 'renter' ? 'renters' : 'owners'})`],
      list.map(({ key, q }) => ({ on: key === sel, c: [`<button class="link" type="button" data-v="${key}">${key === 'c' ? 'Custom: ' : ''}${usd(q.amount)}</button>`, usd(q.adjusted), usd(q.loan), usd(q.cost.total), `<b>${usd(q.required)}</b>`,
        n0(elig(q.renter)), n0(elig(q.owner)), key === '0' ? 'Baseline' : each(k => plus(add(q, k)))] })));
  }

  function monthly(s) {
    const c = s.cost, P = [['Principal and interest', c.principalInterest, '#2B5CE6'], ['Property taxes', c.tax, '#6C8CF0'], ['Homeowners insurance', c.insurance, '#A9BCF7'], ['PMI', c.pmi, '#8A93A6']];
    $('loan').innerHTML = [['Property price', usd(s.price)], ['Gap amount', (s.amount ? '−' : '') + usd(s.amount)], ['Adjusted purchase price', usd(s.adjusted), 1], [`Down payment (${S.downPct}%)`, '−' + usd(s.downPayment)], ['Mortgage amount', usd(s.loan), 1]]
      .map(([l, v, t]) => `<dt${t ? ' class="t"' : ''}>${l}</dt><dd${t ? ' class="t"' : ''}>${v}</dd>`).join('');
    $('pay').innerHTML = P.filter(p => p[1] > .5).map(p => `<div style="flex:${p[1]} 1 0;background:${p[2]}" data-tip="${p[0]}\n${usd(p[1])} a month"></div>`).join('');
    $('cost').innerHTML = P.map(p => `<dt><i style="background:${p[2]}"></i>${p[0]}</dt><dd>${usd(p[1])} <span>${pct(c.total ? p[1] / c.total : 0)}</span></dd>`).join('') + `<dt class="t">Total monthly cost</dt><dd class="t">${usd(c.total)} <span>100%</span></dd>`;
  }

  function rentCompare(type, place, price) {
    $('rent-card').hidden = type.units === 1; if (type.units === 1) return;
    const off = run(type, place, price, S.amount, { rentOn: false }), on = run(type, place, price, S.amount, { rentOn: true });
    $('rent-lead').textContent = `${on.rent.rented} unit${on.rent.rented === 1 ? '' : 's'} rented at ${usd(S.rentPerUnit)}. ${usd(on.rent.counted)} a month is counted as income.`;
    const rows = [['Required annual income', q => `<b>${usd(q.required)}</b>`]].concat(shown().map(k => [`${GROUPS[k][0]}, potentially eligible`, q => n0(elig(q[k]))]));
    $('rentcmp').innerHTML = table(['', 'Without rental income', 'With rental income'], rows.map(([l, f]) => ({ c: [l, f(off), f(on)] })));
    $('rent-use').textContent = `Results above ${S.rentOn ? 'include' : 'do not include'} rental income.`;
  }

  V.bindTip(document.body);
  render();
})();
